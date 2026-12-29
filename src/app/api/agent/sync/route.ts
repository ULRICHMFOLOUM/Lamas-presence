import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { dechiffrerGabarit } from "@/lib/crypto";

/**
 * Endpoint dédié à l'Agent local TATVIK TMF20 (Diagramme de séquence 4.2 :
 * "Comparer aux gabarits synchronisés") authentifié par codePoste + clé secrète.
 */
export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const codePoste = String(body.codePoste || "").trim().toUpperCase();
    const cleSecrete = String(body.cleSecrete || "").trim();

    if (!codePoste || !cleSecrete) {
      return NextResponse.json(
        { error: "codePoste et cleSecrete requis" },
        { status: 400 }
      );
    }

    const appareil = await prisma.appareil.findUnique({ where: { codePoste } });
    if (!appareil || !appareil.autorise) {
      return NextResponse.json(
        { error: "Appareil non autorisé" },
        { status: 403 }
      );
    }

    const validKey = await bcrypt.compare(cleSecrete, appareil.cleSecreteHash);
    if (!validKey) {
      return NextResponse.json(
        { error: "Clé secrète appareil invalide" },
        { status: 401 }
      );
    }

    const empreintes = await prisma.empreinteBiometrique.findMany({
      where: { active: true, employe: { actif: true } },
      include: {
        employe: {
          select: { id: true, matricule: true, nom: true, prenom: true },
        },
      },
    });

    const gabarits = empreintes.map((e) => ({
      employeId: e.employe.id,
      matricule: e.employe.matricule,
      nomComplet: `${e.employe.prenom} ${e.employe.nom}`,
      doigt: e.doigt,
      gabarit: dechiffrerGabarit(e.gabaritChiffre),
    }));

    return NextResponse.json({
      appareil: appareil.codePoste,
      total: gabarits.length,
      gabarits,
    });
  } catch (error) {
    console.error("POST /api/agent/sync error:", error);
    return NextResponse.json({ error: "Erreur synchronisation agent" }, { status: 500 });
  }
}

