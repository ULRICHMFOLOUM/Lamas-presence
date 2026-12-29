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

    const employes = await prisma.employe.findMany({
      include: {
        service: true,
        horaire: true,
        utilisateur: { select: { id: true, email: true, role: true } },
        empreintes: { where: { active: true }, select: { id: true, doigt: true, dateEnregistrement: true } },
      },
      orderBy: { matricule: "asc" },
    });

    return NextResponse.json({ employes });
  } catch (error) {
    console.error("GET /api/employes error:", error);
    return NextResponse.json({ error: "Erreur chargement employés" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Réservé à l'Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const matricule = String(body.matricule || "").trim().toUpperCase();
    const nom = String(body.nom || "").trim();
    const prenom = String(body.prenom || "").trim();
    const poste = String(body.poste || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const motDePasse = String(body.motDePasse || "Lamas@2026");
    const role = (body.role as "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE") || "EMPLOYE";
    const serviceId = body.serviceId ? Number(body.serviceId) : null;
    const horaireId = body.horaireId ? Number(body.horaireId) : null;
    const codeSecours = String(body.codeSecours || "1234").trim();
    const consentementBiometrie = Boolean(body.consentementBiometrie);

    if (!matricule || !nom || !prenom || !poste) {
      return NextResponse.json({ error: "Champs obligatoires manquants" }, { status: 400 });
    }

    const existing = await prisma.employe.findUnique({ where: { matricule } });
    if (existing) {
      return NextResponse.json({ error: "Ce matricule existe déjà" }, { status: 409 });
    }

    const codeSecoursHash = await bcrypt.hash(codeSecours, 10);
    let utilisateurId: string | null = null;

    if (email) {
      const existingUser = await prisma.utilisateur.findUnique({ where: { email } });
      if (existingUser) {
        return NextResponse.json({ error: "Cet email utilisateur existe déjà" }, { status: 409 });
      }
      const motDePasseHash = await bcrypt.hash(motDePasse, 10);
      const user = await prisma.utilisateur.create({
        data: {
          email,
          motDePasseHash,
          role,
          name: `${prenom} ${nom}`,
        },
      });
      utilisateurId = user.id;
    }

    const employe = await prisma.employe.create({
      data: {
        matricule,
        nom,
        prenom,
        poste,
        actif: true,
        consentementBiometrie,
        dateConsentement: consentementBiometrie ? new Date() : null,
        codeSecoursHash,
        utilisateurId,
        serviceId,
        horaireId,
      },
      include: { service: true, horaire: true, empreintes: true },
    });

    await logAudit({
      action: "CREATION_EMPLOYE",
      cible: matricule,
      details: `${prenom} ${nom} (${poste})`,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({ employe }, { status: 201 });
  } catch (error) {
    console.error("POST /api/employes error:", error);
    return NextResponse.json({ error: "Erreur création employé" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
      return NextResponse.json({ error: "Réservé à l'Administrateur" }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID employé requis" }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (typeof body.actif === "boolean") data.actif = body.actif;
    if (typeof body.consentementBiometrie === "boolean") {
      data.consentementBiometrie = body.consentementBiometrie;
      if (body.consentementBiometrie) data.dateConsentement = new Date();
    }
    if (body.poste) data.poste = String(body.poste).trim();
    if (body.serviceId !== undefined) data.serviceId = body.serviceId ? Number(body.serviceId) : null;
    if (body.horaireId !== undefined) data.horaireId = body.horaireId ? Number(body.horaireId) : null;

    const updated = await prisma.employe.update({
      where: { id },
      data,
      include: { service: true, horaire: true, empreintes: true },
    });

    await logAudit({
      action: updated.actif ? "MAJ_EMPLOYE" : "DESACTIVATION_EMPLOYE",
      cible: updated.matricule,
      details: `Actif=${updated.actif}`,
      utilisateurId: session.user.id,
    });

    return NextResponse.json({ employe: updated });
  } catch (error) {
    console.error("PATCH /api/employes error:", error);
    return NextResponse.json({ error: "Erreur mise à jour employé" }, { status: 500 });
  }
}
