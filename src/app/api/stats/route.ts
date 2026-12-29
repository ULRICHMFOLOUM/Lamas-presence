import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  try {
    await ensureSeeded();

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      totalEmployes,
      employesActifs,
      empreintesEnrolees,
      appareilsAutorises,
      pointagesAujourdhui,
      congesEnAttente,
    ] = await Promise.all([
      prisma.employe.count(),
      prisma.employe.count({ where: { actif: true } }),
      prisma.empreinteBiometrique.count({ where: { active: true } }),
      prisma.appareil.count({ where: { autorise: true } }),
      prisma.pointage.findMany({
        where: { datePointage: { gte: startOfDay } },
        include: { employe: { include: { service: true } }, appareil: true },
        orderBy: { heureArrivee: "desc" },
      }),
      prisma.conge.count({ where: { statut: "EN_ATTENTE" } }),
    ]);

    const employesPresentsIds = new Set(pointagesAujourdhui.map((p) => p.employeId));
    const retardsAujourdhui = pointagesAujourdhui.filter((p) => p.enRetard).length;
    const sessionsOuvertes = pointagesAujourdhui.filter((p) => !p.heureDepart).length;

    return NextResponse.json({
      totalEmployes,
      employesActifs,
      empreintesEnrolees,
      appareilsAutorises,
      presentsAujourdhui: employesPresentsIds.size,
      retardsAujourdhui,
      sessionsOuvertes,
      congesEnAttente,
      derniersPointages: pointagesAujourdhui.slice(0, 6).map((p) => ({
        id: p.id,
        employeNom: `${p.employe.prenom} ${p.employe.nom}`,
        matricule: p.employe.matricule,
        service: p.employe.service?.nom || "Général",
        heureArrivee: p.heureArrivee,
        heureDepart: p.heureDepart,
        statut: p.statut,
        enRetard: p.enRetard,
        minutesRetard: p.minutesRetard,
        methode: p.methode,
      })),
    });
  } catch (error) {
    console.error("GET /api/stats error:", error);
    return NextResponse.json({ error: "Erreur serveur statistiques" }, { status: 500 });
  }
}

