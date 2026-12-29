import { prisma } from "@/lib/prisma";

/**
 * Journal d'audit immuable (aucune route de suppression exposée).
 */
export async function logAudit(params: {
  action: string;
  cible: string;
  details?: string;
  utilisateurId?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        action: params.action,
        cible: params.cible,
        details: params.details,
        utilisateurId: params.utilisateurId ?? null,
      },
    });
  } catch (err) {
    console.error("AuditLog write error:", err);
  }
}

