import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { calculerHashGabarit, chiffrerGabarit } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json(
        { error: "Accès réservé à l'Administrateur" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const employeId = Number(body.employeId);
    const doigt = String(body.doigt || "Index droit");
    const templateData = String(body.templateData || "").trim();
    const consentementRecueilli = Boolean(body.consentementRecueilli);

    if (!employeId || !templateData) {
      return NextResponse.json(
        { error: "Employé et gabarit TATVIK TMF20 requis" },
        { status: 400 }
      );
    }

    const employe = await prisma.employe.findUnique({ where: { id: employeId } });
    if (!employe) {
      return NextResponse.json({ error: "Employé introuvable" }, { status: 404 });
    }

    if (!employe.consentementBiometrie && !consentementRecueilli) {
      return NextResponse.json(
        { error: "Le consentement biométrique de l'employé doit être recueilli avant l'enrôlement." },
        { status: 400 }
      );
    }

    if (consentementRecueilli && !employe.consentementBiometrie) {
      await prisma.employe.update({
        where: { id: employeId },
        data: { consentementBiometrie: true, dateConsentement: new Date() },
      });
    }

    const empreinteHash = calculerHashGabarit(templateData);
    const gabaritChiffre = chiffrerGabarit(templateData);

    const existingSameFinger = await prisma.empreinteBiometrique.findFirst({
      where: { employeId, doigt, active: true },
    });

    if (existingSameFinger) {
      await prisma.empreinteBiometrique.update({
        where: { id: existingSameFinger.id },
        data: { active: false },
      });
    }

    const created = await prisma.empreinteBiometrique.create({
      data: {
        employeId,
        doigt,
        gabaritChiffre,
        empreinteHash,
        active: true,
      },
    });

    await logAudit({
      action: "ENROLEMENT_EMPREINTE",
      cible: employe.matricule,
      details: `${doigt} enrôlé (AES-256-GCM)`,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({
      success: true,
      message: `Empreinte (${doigt}) enrôlée et chiffrée AES-256-GCM pour ${employe.prenom} ${employe.nom}`,
      empreinte: {
        id: created.id,
        doigt: created.doigt,
        dateEnregistrement: created.dateEnregistrement,
      },
    });
  } catch (error) {
    console.error("POST /api/enrolement error:", error);
    return NextResponse.json({ error: "Erreur d'enrôlement biométrique" }, { status: 500 });
  }
}

/**
 * Test de reconnaissance TATVIK TMF20 sans enregistrer de pointage.
 */
export async function PUT(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Accès réservé à l'Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const templateData = String(body.templateData || "").trim();
    if (!templateData) {
      return NextResponse.json({ error: "Gabarit requis pour le test" }, { status: 400 });
    }

    const hash = calculerHashGabarit(templateData);
    const match = await prisma.empreinteBiometrique.findFirst({
      where: { empreinteHash: hash, active: true },
      include: { employe: { select: { matricule: true, nom: true, prenom: true } } },
    });

    if (!match) {
      return NextResponse.json({
        recognized: false,
        message: "Test négatif : empreinte non reconnue dans les gabarits actifs.",
      });
    }

    return NextResponse.json({
      recognized: true,
      message: `Test réussi : reconnu comme ${match.employe.prenom} ${match.employe.nom} (${match.employe.matricule}) — ${match.doigt}.`,
    });
  } catch (error) {
    console.error("PUT /api/enrolement error:", error);
    return NextResponse.json({ error: "Erreur test reconnaissance" }, { status: 500 });
  }
}

/**
 * Suppression des gabarits biométriques d'un employé parti.
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Accès réservé à l'Administrateur" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const employeId = Number(searchParams.get("employeId"));
    if (!employeId) {
      return NextResponse.json({ error: "employeId requis" }, { status: 400 });
    }

    const emp = await prisma.employe.findUnique({ where: { id: employeId } });
    if (!emp) {
      return NextResponse.json({ error: "Employé introuvable" }, { status: 404 });
    }

    const deleted = await prisma.empreinteBiometrique.deleteMany({
      where: { employeId },
    });

    await logAudit({
      action: "SUPPRESSION_GABARITS",
      cible: emp.matricule,
      details: `${deleted.count} gabarit(s) supprimé(s)`,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({
      success: true,
      message: `${deleted.count} gabarit(s) biométrique(s) supprimé(s) pour ${emp.prenom} ${emp.nom}.`,
    });
  } catch (error) {
    console.error("DELETE /api/enrolement error:", error);
    return NextResponse.json({ error: "Erreur suppression gabarits" }, { status: 500 });
  }
}
