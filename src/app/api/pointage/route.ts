import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { calculerHashGabarit } from "@/lib/crypto";
import { evaluerRetard } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");

    if (scope === "kiosk") {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const recent = await prisma.pointage.findMany({
        where: { datePointage: { gte: startOfDay } },
        include: {
          employe: { include: { service: true } },
          appareil: true,
        },
        orderBy: { heureArrivee: "desc" },
        take: 12,
      });

      const employesDemo = await prisma.employe.findMany({
        where: { actif: true },
        select: {
          id: true,
          matricule: true,
          nom: true,
          prenom: true,
          poste: true,
          empreintes: { where: { active: true }, select: { id: true, doigt: true } },
        },
        orderBy: { matricule: "asc" },
      });

      return NextResponse.json({ recent, employesDemo });
    }

    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
    }

    const whereClause =
      session.user.role === "EMPLOYE" && session.user.employeId
        ? { employeId: session.user.employeId }
        : {};

    const rawPointages = await prisma.pointage.findMany({
      where: whereClause,
      include: {
        employe: { include: { service: true, horaire: true } },
        appareil: true,
        corrections: { include: { utilisateur: { select: { name: true, email: true } } } },
      },
      orderBy: { heureArrivee: "desc" },
      take: 250,
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    // Règle : "Arrivée sans départ (jour passé) -> Statut à régulariser"
    const pointages = rawPointages.map((p) => {
      if (!p.heureDepart && new Date(p.datePointage) < todayStart && p.statut !== "REGULARISE") {
        return { ...p, statut: "A_REGULARISER" };
      }
      return p;
    });

    if (session.user.role === "EMPLOYE") {
      return NextResponse.json({ pointages });
    }

    const [actifs, pointagesJour, congesApprouvesJour, corrections, jourFerieAujourdhui] =
      await Promise.all([
        prisma.employe.findMany({
          where: { actif: true },
          include: { service: true, horaire: true },
          orderBy: { matricule: "asc" },
        }),
        prisma.pointage.findMany({
          where: { datePointage: { gte: todayStart } },
          select: { employeId: true },
        }),
        prisma.conge.findMany({
          where: {
            statut: "APPROUVE",
            dateDebut: { lte: todayEnd },
            dateFin: { gte: todayStart },
          },
          select: { employeId: true, type: true, motif: true },
        }),
        prisma.correction.findMany({
          include: {
            utilisateur: { select: { name: true, email: true } },
            pointage: {
              include: {
                employe: { select: { matricule: true, nom: true, prenom: true } },
              },
            },
          },
          orderBy: { dateCorrection: "desc" },
          take: 40,
        }),
        prisma.jourFerie.findFirst({
          where: { date: { gte: todayStart, lte: todayEnd } },
        }),
      ]);

    const dayOfWeek = todayStart.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isJourTravaille = !jourFerieAujourdhui && !isWeekend;

    const presentIds = new Set(pointagesJour.map((p) => p.employeId));
    const congeMap = new Map(congesApprouvesJour.map((c) => [c.employeId, c]));

    // Règle : "Aucun pointage, sans congé ni mission validés -> Statut absent, un jour travaillé seulement"
    const absentsAujourdhui = isJourTravaille
      ? actifs
          .filter((e) => !presentIds.has(e.id) && !congeMap.has(e.id))
          .map((e) => ({
            id: e.id,
            matricule: e.matricule,
            nom: e.nom,
            prenom: e.prenom,
            poste: e.poste,
            service: e.service?.nom || "Général",
            horaire: e.horaire ? `${e.horaire.heureDebut} - ${e.horaire.heureFin}` : "08:00 - 17:00",
          }))
      : [];

    const enCongeAujourdhui = actifs
      .filter((e) => congeMap.has(e.id))
      .map((e) => ({
        id: e.id,
        matricule: e.matricule,
        nom: e.nom,
        prenom: e.prenom,
        service: e.service?.nom || "Général",
        type: congeMap.get(e.id)?.type || "CONGE",
      }));

    return NextResponse.json({
      pointages,
      absentsAujourdhui,
      enCongeAujourdhui,
      corrections,
      presentsJourCount: presentIds.size,
      isJourTravaille,
      jourFerieNom: jourFerieAujourdhui?.nom || null,
    });
  } catch (error) {
    console.error("GET /api/pointage error:", error);
    return NextResponse.json({ error: "Erreur chargement des pointages" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const mode = String(body.mode || "BIOMETRIE_TMF20");
    const codePoste = String(body.codePoste || "TATVIK-TMF20-01");
    const clientEventId = body.clientEventId ? String(body.clientEventId).trim() : null;

    // Idempotence hors-ligne : "Au retour du réseau, il les envoie ; le serveur ignore les doublons"
    if (clientEventId) {
      const duplicate = await prisma.pointage.findUnique({
        where: { clientEventId },
      });
      if (duplicate) {
        return NextResponse.json({
          duplicate: true,
          ignored: true,
          message: "Passage déjà synchronisé (doublon ignoré).",
          pointage: duplicate,
        });
      }
    }

    const appareil = await prisma.appareil.findUnique({
      where: { codePoste },
    });

    if (!appareil || !appareil.autorise) {
      return NextResponse.json(
        { error: "Poste de pointage non autorisé ou introuvable" },
        { status: 403 }
      );
    }

    let employe = null;

    if (mode === "BIOMETRIE_TMF20") {
      const templateData = String(body.templateData || "").trim();
      if (!templateData) {
        return NextResponse.json(
          { error: "Aucun gabarit biométrique reçu du lecteur TATVIK TMF20" },
          { status: 400 }
        );
      }

      const hash = calculerHashGabarit(templateData);
      const empreinte = await prisma.empreinteBiometrique.findFirst({
        where: { empreinteHash: hash, active: true },
        include: {
          employe: { include: { service: true, horaire: true } },
        },
      });

      if (!empreinte) {
        return NextResponse.json(
          {
            error: "Empreinte non reconnue par le lecteur TATVIK TMF20. Utilisez le code de secours.",
            needBackupCode: true,
          },
          { status: 404 }
        );
      }
      employe = empreinte.employe;
    } else if (mode === "CODE_SECOURS") {
      const matricule = String(body.matricule || "").trim().toUpperCase();
      const codeSecours = String(body.codeSecours || "").trim();
      if (!matricule || !codeSecours) {
        return NextResponse.json(
          { error: "Matricule et code de secours obligatoires" },
          { status: 400 }
        );
      }

      const found = await prisma.employe.findUnique({
        where: { matricule },
        include: { service: true, horaire: true },
      });

      if (!found || !found.codeSecoursHash) {
        return NextResponse.json(
          { error: "Matricule ou code de secours invalide" },
          { status: 401 }
        );
      }

      const pinOk = await bcrypt.compare(codeSecours, found.codeSecoursHash);
      if (!pinOk) {
        return NextResponse.json(
          { error: "Code de secours incorrect" },
          { status: 401 }
        );
      }
      employe = found;
    } else {
      return NextResponse.json({ error: "Mode de pointage invalide" }, { status: 400 });
    }

    if (!employe || !employe.actif) {
      return NextResponse.json(
        { error: "Employé inactif ou introuvable" },
        { status: 403 }
      );
    }

    const now = body.offlineTimestamp ? new Date(body.offlineTimestamp) : new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    // Règle : Deux passages en moins de 2 minutes -> refusé
    const dernierPointage = await prisma.pointage.findFirst({
      where: { employeId: employe.id },
      orderBy: { heureArrivee: "desc" },
    });

    if (dernierPointage) {
      const dernierEvenement = dernierPointage.heureDepart ?? dernierPointage.heureArrivee;
      const diffMs = Math.abs(now.getTime() - dernierEvenement.getTime());
      if (diffMs < 2 * 60 * 1000) {
        const secondesRestantes = Math.ceil((2 * 60 * 1000 - diffMs) / 1000);
        return NextResponse.json(
          {
            error: `Second passage en moins de 2 minutes refusé (${secondesRestantes}s restantes).`,
            antiBounce: true,
          },
          { status: 429 }
        );
      }
    }

    const sessionOuverte = await prisma.pointage.findFirst({
      where: {
        employeId: employe.id,
        datePointage: { gte: todayStart, lt: new Date(todayStart.getTime() + 86400000) },
        heureDepart: null,
      },
      orderBy: { heureArrivee: "desc" },
    });

    if (sessionOuverte) {
      const updated = await prisma.pointage.update({
        where: { id: sessionOuverte.id },
        data: {
          heureDepart: now,
          statut: sessionOuverte.enRetard ? "RETARD" : "SORTIE_TERMINEE",
        },
        include: { employe: { include: { service: true } }, appareil: true },
      });

      const dureeMinutes = Math.max(
        1,
        Math.round((now.getTime() - sessionOuverte.heureArrivee.getTime()) / 60000)
      );

      return NextResponse.json({
        action: "DEPART",
        message: `Départ confirmé pour ${employe.prenom} ${employe.nom} (${dureeMinutes} min)`,
        dureeMinutes,
        pointage: updated,
        employe: {
          id: employe.id,
          matricule: employe.matricule,
          nom: employe.nom,
          prenom: employe.prenom,
          poste: employe.poste,
          service: employe.service?.nom || "Général",
        },
      });
    }

    const heureDebut = employe.horaire?.heureDebut || "08:00";
    const tolerance = employe.horaire?.toleranceMinutes ?? 15;
    const { enRetard, minutesRetard } = evaluerRetard(now, heureDebut, tolerance);

    const created = await prisma.pointage.create({
      data: {
        clientEventId,
        datePointage: todayStart,
        heureArrivee: now,
        statut: enRetard ? "RETARD" : "PRESENT",
        enRetard,
        minutesRetard,
        methode: mode,
        horaireDebutSnapshot: heureDebut,
        toleranceSnapshot: tolerance,
        employeId: employe.id,
        appareilId: appareil.id,
      },
      include: { employe: { include: { service: true } }, appareil: true },
    });

    return NextResponse.json({
      action: "ARRIVEE",
      enRetard,
      minutesRetard,
      message: enRetard
        ? `Arrivée enregistrée avec retard (+${minutesRetard} min)`
        : `Arrivée confirmée à l'heure pour ${employe.prenom} ${employe.nom}`,
      pointage: created,
      employe: {
        id: employe.id,
        matricule: employe.matricule,
        nom: employe.nom,
        prenom: employe.prenom,
        poste: employe.poste,
        service: employe.service?.nom || "Général",
      },
    });
  } catch (error) {
    console.error("POST /api/pointage error:", error);
    return NextResponse.json({ error: "Erreur lors du pointage" }, { status: 500 });
  }
}
