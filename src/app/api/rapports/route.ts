import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { calculerDureeMinutes } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function buildRapportRows(params: {
  type: string;
  periodeDebut: Date;
  periodeFin: Date;
  portee: string;
  serviceId?: number | null;
  employeId?: number | null;
}) {
  const { type, periodeDebut, periodeFin, portee, serviceId, employeId } = params;

  const empWhere: Record<string, unknown> = {};
  if (portee === "SERVICE" && serviceId) empWhere.serviceId = serviceId;
  if (portee === "EMPLOYE" && employeId) empWhere.id = employeId;

  const employes = await prisma.employe.findMany({
    where: empWhere,
    include: { service: true, horaire: true },
    orderBy: { matricule: "asc" },
  });

  const pointages = await prisma.pointage.findMany({
    where: {
      datePointage: { gte: periodeDebut, lte: periodeFin },
      employeId: { in: employes.map((e) => e.id) },
    },
    include: {
      employe: { include: { service: true } },
      corrections: true,
    },
    orderBy: { heureArrivee: "asc" },
  });

  const conges = await prisma.conge.findMany({
    where: {
      statut: "APPROUVE",
      employeId: { in: employes.map((e) => e.id) },
      dateDebut: { lte: periodeFin },
      dateFin: { gte: periodeDebut },
    },
  });

  if (type === "ANOMALIES") {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return pointages
      .filter(
        (p) =>
          p.corrections.length > 0 ||
          (!p.heureDepart && new Date(p.datePointage) < todayStart) ||
          p.statut === "A_REGULARISER"
      )
      .map((p) => ({
        matricule: p.employe.matricule,
        employe: `${p.employe.prenom} ${p.employe.nom}`,
        service: p.employe.service?.nom || "Général",
        date: p.datePointage,
        detail: !p.heureDepart ? "Arrivée sans départ (à régulariser)" : "Correction manuelle",
        statut: !p.heureDepart ? "A_REGULARISER" : p.statut,
        corrections: p.corrections.length,
      }));
  }

  if (type === "JOURNALIER" || type === "INDIVIDUEL") {
    return pointages.map((p) => ({
      matricule: p.employe.matricule,
      employe: `${p.employe.prenom} ${p.employe.nom}`,
      service: p.employe.service?.nom || "Général",
      date: p.datePointage,
      heureArrivee: p.heureArrivee,
      heureDepart: p.heureDepart,
      dureeMinutes: calculerDureeMinutes(p.heureArrivee, p.heureDepart),
      minutesRetard: p.minutesRetard,
      statut:
        !p.heureDepart && new Date(p.datePointage) < new Date(new Date().setHours(0, 0, 0, 0))
          ? "A_REGULARISER"
          : p.statut,
    }));
  }

  // HEBDOMADAIRE, MENSUEL, GLOBAL, SERVICE -> une ligne par employé avec ses totaux
  return employes.map((emp) => {
    const empPointages = pointages.filter((p) => p.employeId === emp.id);
    const joursPresents = new Set(
      empPointages.map((p) => new Date(p.datePointage).toISOString().slice(0, 10))
    ).size;
    const totalMinutes = empPointages.reduce(
      (acc, p) => acc + calculerDureeMinutes(p.heureArrivee, p.heureDepart),
      0
    );
    const totalRetardMin = empPointages.reduce((acc, p) => acc + p.minutesRetard, 0);
    const nbRetards = empPointages.filter((p) => p.enRetard).length;
    const nbConges = conges.filter((c) => c.employeId === emp.id).length;

    return {
      matricule: emp.matricule,
      employe: `${emp.prenom} ${emp.nom}`,
      service: emp.service?.nom || "Général",
      joursPresents,
      totalMinutes,
      nbRetards,
      totalRetardMin,
      nbConges,
    };
  });
}

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = await auth();
    if (!session?.user || !["RESPONSABLE_RH", "ADMINISTRATEUR"].includes(session.user.role)) {
      return NextResponse.json({ error: "Accès réservé RH / Administrateur" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const type = String(searchParams.get("type") || "MENSUEL");
    const portee = String(searchParams.get("portee") || "TOUS");
    const serviceId = searchParams.get("serviceId") ? Number(searchParams.get("serviceId")) : null;
    const employeId = searchParams.get("employeId") ? Number(searchParams.get("employeId")) : null;

    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const periodeDebut = searchParams.get("debut")
      ? new Date(String(searchParams.get("debut")))
      : defaultStart;
    const periodeFin = searchParams.get("fin")
      ? new Date(`${searchParams.get("fin")}T23:59:59.999`)
      : defaultEnd;

    const [lignes, archives] = await Promise.all([
      buildRapportRows({ type, periodeDebut, periodeFin, portee, serviceId, employeId }),
      prisma.rapportArchive.findMany({
        orderBy: [{ createdAt: "desc" }, { version: "desc" }],
        take: 40,
      }),
    ]);

    return NextResponse.json({
      type,
      portee,
      periodeDebut,
      periodeFin,
      lignes,
      archives,
    });
  } catch (error) {
    console.error("GET /api/rapports error:", error);
    return NextResponse.json({ error: "Erreur génération rapport" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || !["RESPONSABLE_RH", "ADMINISTRATEUR"].includes(session.user.role)) {
      return NextResponse.json({ error: "Accès réservé RH / Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const type = String(body.type || "MENSUEL");
    const portee = String(body.portee || "TOUS");
    const moisCle = body.moisCle ? String(body.moisCle) : null;
    const cloture = Boolean(body.cloture);
    const periodeDebut = new Date(body.periodeDebut);
    const periodeFin = new Date(body.periodeFin);

    const lignes = await buildRapportRows({
      type,
      periodeDebut,
      periodeFin,
      portee,
      serviceId: body.serviceId ? Number(body.serviceId) : null,
      employeId: body.employeId ? Number(body.employeId) : null,
    });

    const latest = moisCle
      ? await prisma.rapportArchive.findFirst({
          where: { moisCle },
          orderBy: { version: "desc" },
        })
      : null;

    const nextVersion = latest ? latest.version + 1 : 1;

    const archive = await prisma.rapportArchive.create({
      data: {
        type,
        periodeDebut,
        periodeFin,
        portee,
        moisCle,
        version: nextVersion,
        cloture,
        auteurNom: session.user.name || session.user.email || "RH LAMAS",
        donneesJson: JSON.stringify(lignes),
      },
    });

    await logAudit({
      action: cloture ? "CLOTURE_MOIS" : "ARCHIVE_RAPPORT",
      cible: moisCle || type,
      details: `Version ${nextVersion} archivée par ${archive.auteurNom}`,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({ archive }, { status: 201 });
  } catch (error) {
    console.error("POST /api/rapports error:", error);
    return NextResponse.json({ error: "Erreur archivage rapport" }, { status: 500 });
  }
}

