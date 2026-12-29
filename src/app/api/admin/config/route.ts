import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await ensureSeeded();
    const session = await auth();
    if (!session?.user || !["ADMINISTRATEUR", "RESPONSABLE_RH"].includes(session.user.role)) {
      return NextResponse.json({ error: "Accès non autorisé" }, { status: 403 });
    }

    const [services, horaires, appareils, utilisateurs, joursFeries, auditLogs] = await Promise.all([
      prisma.service.findMany({
        include: { _count: { select: { employes: true } } },
        orderBy: { nom: "asc" },
      }),
      prisma.horaire.findMany({
        include: { _count: { select: { employes: true } } },
        orderBy: { id: "asc" },
      }),
      prisma.appareil.findMany({ orderBy: { id: "asc" } }),
      prisma.utilisateur.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          employe: { select: { id: true, matricule: true, nom: true, prenom: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.jourFerie.findMany({ orderBy: { date: "asc" } }),
      prisma.auditLog.findMany({
        include: { utilisateur: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
    ]);

    return NextResponse.json({
      services,
      horaires,
      appareils,
      utilisateurs,
      joursFeries,
      auditLogs,
    });
  } catch (error) {
    console.error("GET /api/admin/config error:", error);
    return NextResponse.json({ error: "Erreur configuration" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Réservé à l'Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const entity = String(body.entity || "");

    if (entity === "SERVICE") {
      const nom = String(body.nom || "").trim();
      if (!nom) return NextResponse.json({ error: "Nom de service requis" }, { status: 400 });
      const service = await prisma.service.create({ data: { nom } });
      await logAudit({
        action: "CREATION_SERVICE",
        cible: nom,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ service }, { status: 201 });
    }

    if (entity === "HORAIRE") {
      const nom = String(body.nom || "Nouvel Horaire").trim();
      const heureDebut = String(body.heureDebut || "08:00");
      const heureFin = String(body.heureFin || "17:00");
      const toleranceMinutes = Number(body.toleranceMinutes ?? 15);
      const horaire = await prisma.horaire.create({
        data: { nom, heureDebut, heureFin, toleranceMinutes },
      });
      await logAudit({
        action: "CREATION_HORAIRE",
        cible: nom,
        details: `${heureDebut}-${heureFin} (tolérance ${toleranceMinutes} min)`,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ horaire }, { status: 201 });
    }

    if (entity === "JOUR_FERIE") {
      const nom = String(body.nom || "").trim();
      const dateStr = String(body.date || "");
      const date = new Date(dateStr);
      date.setHours(0, 0, 0, 0);
      if (!nom || isNaN(date.getTime())) {
        return NextResponse.json({ error: "Date et nom du jour férié requis" }, { status: 400 });
      }
      const jourFerie = await prisma.jourFerie.create({
        data: { nom, date },
      });
      await logAudit({
        action: "AJOUT_JOUR_FERIE",
        cible: nom,
        details: date.toISOString().slice(0, 10),
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ jourFerie }, { status: 201 });
    }

    if (entity === "APPAREIL") {
      const nom = String(body.nom || "").trim();
      const codePoste = String(body.codePoste || "").trim().toUpperCase();
      const cleSecrete = String(body.cleSecrete || "TMF20-SECRET-LAMAS").trim();
      if (!nom || !codePoste) {
        return NextResponse.json({ error: "Nom et code poste requis" }, { status: 400 });
      }
      const cleSecreteHash = await bcrypt.hash(cleSecrete, 10);
      const appareil = await prisma.appareil.create({
        data: {
          nom,
          codePoste,
          modele: "TATVIK TMF20 (FAP20 RD)",
          cleSecreteHash,
          autorise: true,
        },
      });
      await logAudit({
        action: "AUTORISATION_APPAREIL",
        cible: codePoste,
        details: nom,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ appareil }, { status: 201 });
    }

    return NextResponse.json({ error: "Entité inconnue" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/config error:", error);
    return NextResponse.json({ error: "Erreur création configuration" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Réservé à l'Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const entity = String(body.entity || "");

    if (entity === "APPAREIL") {
      const id = Number(body.id);
      const autorise = Boolean(body.autorise);
      const appareil = await prisma.appareil.update({
        where: { id },
        data: { autorise },
      });
      await logAudit({
        action: autorise ? "ACTIVATION_APPAREIL" : "BLOCAGE_APPAREIL",
        cible: appareil.codePoste,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ appareil });
    }

    if (entity === "UTILISATEUR_ROLE") {
      const id = String(body.id || "");
      const role = body.role as "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE";
      const utilisateur = await prisma.utilisateur.update({
        where: { id },
        data: { role },
      });
      await logAudit({
        action: "CHANGEMENT_ROLE",
        cible: utilisateur.email,
        details: `Nouveau rôle : ${role}`,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ utilisateur });
    }

    if (entity === "UTILISATEUR_EMPLOYE") {
      const utilisateurId = String(body.utilisateurId || "");
      const employeId = body.employeId ? Number(body.employeId) : null;

      await prisma.$transaction(async (tx) => {
        await tx.employe.updateMany({
          where: { utilisateurId },
          data: { utilisateurId: null },
        });
        if (employeId) {
          await tx.employe.update({
            where: { id: employeId },
            data: { utilisateurId },
          });
        }
      });
      await logAudit({
        action: "LIAISON_COMPTE_EMPLOYE",
        cible: utilisateurId,
        details: employeId ? `Lié à employé #${employeId}` : "Détaché",
        utilisateurId: session.user.id,
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Entité inconnue" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/admin/config error:", error);
    return NextResponse.json({ error: "Erreur mise à jour configuration" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Réservé à l'Administrateur" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const entity = String(searchParams.get("entity") || "");
    const id = Number(searchParams.get("id"));

    if (!entity || !id) {
      return NextResponse.json({ error: "Paramètres entity et id requis" }, { status: 400 });
    }

    if (entity === "SERVICE") {
      const deleted = await prisma.service.delete({ where: { id } });
      await logAudit({
        action: "SUPPRESSION_SERVICE",
        cible: deleted.nom,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ success: true });
    }

    if (entity === "HORAIRE") {
      const deleted = await prisma.horaire.delete({ where: { id } });
      await logAudit({
        action: "SUPPRESSION_HORAIRE",
        cible: deleted.nom,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ success: true });
    }

    if (entity === "JOUR_FERIE") {
      const deleted = await prisma.jourFerie.delete({ where: { id } });
      await logAudit({
        action: "SUPPRESSION_JOUR_FERIE",
        cible: deleted.nom,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ success: true });
    }

    if (entity === "APPAREIL") {
      const deleted = await prisma.appareil.delete({ where: { id } });
      await logAudit({
        action: "SUPPRESSION_APPAREIL",
        cible: deleted.codePoste,
        utilisateurId: session.user.id,
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Entité inconnue" }, { status: 400 });
  } catch (error) {
    console.error("DELETE /api/admin/config error:", error);
    return NextResponse.json({ error: "Erreur suppression configuration" }, { status: 500 });
  }
}
