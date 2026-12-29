import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { buildRapportRows } from "@/app/api/rapports/route";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || !["RESPONSABLE_RH", "ADMINISTRATEUR"].includes(session.user.role)) {
      return NextResponse.json(
        { error: "Régularisation réservée au Responsable RH" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const pointageId = Number(body.pointageId);
    const motif = String(body.motif || "").trim();
    const nouvelleHeureArrivee = body.heureArrivee ? new Date(body.heureArrivee) : null;
    const nouvelleHeureDepart = body.heureDepart ? new Date(body.heureDepart) : null;
    const nouveauStatut = String(body.statut || "REGULARISE");

    if (!pointageId || !motif) {
      return NextResponse.json({ error: "Pointage et motif requis" }, { status: 400 });
    }

    const existing = await prisma.pointage.findUnique({
      where: { id: pointageId },
      include: { employe: { select: { matricule: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Pointage introuvable" }, { status: 404 });
    }

    const ancienneValeur = JSON.stringify({
      heureArrivee: existing.heureArrivee,
      heureDepart: existing.heureDepart,
      statut: existing.statut,
    });

    const heureArriveeFinal =
      nouvelleHeureArrivee && !isNaN(nouvelleHeureArrivee.getTime())
        ? nouvelleHeureArrivee
        : existing.heureArrivee;
    const heureDepartFinal =
      nouvelleHeureDepart && !isNaN(nouvelleHeureDepart.getTime())
        ? nouvelleHeureDepart
        : existing.heureDepart;

    const nouvelleValeur = JSON.stringify({
      heureArrivee: heureArriveeFinal,
      heureDepart: heureDepartFinal,
      statut: nouveauStatut,
    });

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.pointage.update({
        where: { id: pointageId },
        data: {
          heureArrivee: heureArriveeFinal,
          heureDepart: heureDepartFinal,
          statut: nouveauStatut,
          enRetard: nouveauStatut === "RETARD",
          minutesRetard: nouveauStatut === "REGULARISE" ? 0 : existing.minutesRetard,
        },
        include: {
          employe: { include: { service: true } },
          corrections: true,
        },
      });

      const correction = await tx.correction.create({
        data: {
          pointageId,
          utilisateurId: session.user.id,
          motif,
          ancienneValeur,
          nouvelleValeur,
        },
      });

      return { updated, correction };
    });

    // Règle : "Une correction après clôture produit une version 2 ; la version 1 reste disponible."
    const d = new Date(existing.datePointage);
    const moisCle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const archiveCloturee = await prisma.rapportArchive.findFirst({
      where: { moisCle, cloture: true },
      orderBy: { version: "desc" },
    });

    let nouvelleVersionCreee: number | null = null;
    if (archiveCloturee) {
      const periodeDebut = new Date(d.getFullYear(), d.getMonth(), 1);
      const periodeFin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      const lignes = await buildRapportRows({
        type: "MENSUEL",
        periodeDebut,
        periodeFin,
        portee: "TOUS",
      });
      nouvelleVersionCreee = archiveCloturee.version + 1;
      await prisma.rapportArchive.create({
        data: {
          type: "MENSUEL",
          periodeDebut,
          periodeFin,
          portee: "TOUS",
          moisCle,
          version: nouvelleVersionCreee,
          cloture: true,
          auteurNom: session.user.name || session.user.email || "RH LAMAS",
          donneesJson: JSON.stringify(lignes),
        },
      });
    }

    await logAudit({
      action: "REGULARISATION_POINTAGE",
      cible: `${existing.employe.matricule} (#${pointageId})`,
      details: nouvelleVersionCreee
        ? `${motif} — Archive ${moisCle} v${nouvelleVersionCreee} générée`
        : motif,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({
      success: true,
      message: nouvelleVersionCreee
        ? `Pointage régularisé. Mois ${moisCle} déjà clôturé → Archive v${nouvelleVersionCreee} générée (v1 conservée).`
        : "Pointage régularisé et journalisé",
      ...result,
    });
  } catch (error) {
    console.error("POST /api/regularisation error:", error);
    return NextResponse.json({ error: "Erreur de régularisation" }, { status: 500 });
  }
}
