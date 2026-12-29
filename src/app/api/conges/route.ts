import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
    }

    const whereClause =
      session.user.role === "EMPLOYE" && session.user.employeId
        ? { employeId: session.user.employeId }
        : {};

    const conges = await prisma.conge.findMany({
      where: whereClause,
      include: {
        employe: { include: { service: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ conges });
  } catch (error) {
    console.error("GET /api/conges error:", error);
    return NextResponse.json({ error: "Erreur chargement congés" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
    }

    const body = await req.json();
    const employeId = Number(body.employeId || session.user.employeId);
    const dateDebut = new Date(body.dateDebut);
    const dateFin = new Date(body.dateFin);
    const motif = String(body.motif || "").trim();
    const type = String(body.type || "CONGE");

    if (!employeId || isNaN(dateDebut.getTime()) || isNaN(dateFin.getTime()) || !motif) {
      return NextResponse.json({ error: "Dates et motif obligatoires" }, { status: 400 });
    }

    if (
      session.user.role === "EMPLOYE" &&
      session.user.employeId &&
      employeId !== session.user.employeId
    ) {
      return NextResponse.json({ error: "Opération non autorisée" }, { status: 403 });
    }

    const conge = await prisma.conge.create({
      data: {
        employeId,
        dateDebut,
        dateFin,
        motif,
        type,
        statut:
          session.user.role === "RESPONSABLE_RH" || session.user.role === "ADMINISTRATEUR"
            ? String(body.statut || "APPROUVE")
            : "EN_ATTENTE",
      },
      include: { employe: true },
    });

    return NextResponse.json({ conge }, { status: 201 });
  } catch (error) {
    console.error("POST /api/conges error:", error);
    return NextResponse.json({ error: "Erreur création congé" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || !["RESPONSABLE_RH", "ADMINISTRATEUR"].includes(session.user.role)) {
      return NextResponse.json({ error: "Réservé au Responsable RH" }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const statut = String(body.statut || "");

    if (!id || !["APPROUVE", "REFUSE", "EN_ATTENTE"].includes(statut)) {
      return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
    }

    const conge = await prisma.conge.update({
      where: { id },
      data: { statut },
      include: { employe: true },
    });

    return NextResponse.json({ conge });
  } catch (error) {
    console.error("PATCH /api/conges error:", error);
    return NextResponse.json({ error: "Erreur mise à jour congé" }, { status: 500 });
  }
}

