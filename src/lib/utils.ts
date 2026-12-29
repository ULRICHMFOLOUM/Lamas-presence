import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatHeure(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "—";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return d.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateFr(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "—";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function calculerDureeMinutes(
  heureArrivee: Date | string,
  heureDepart?: Date | string | null
): number {
  if (!heureDepart) return 0;
  const start = typeof heureArrivee === "string" ? new Date(heureArrivee) : heureArrivee;
  const end = typeof heureDepart === "string" ? new Date(heureDepart) : heureDepart;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export function formatDuree(minutes: number): string {
  if (minutes <= 0) return "En cours";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function evaluerRetard(
  heureArrivee: Date,
  heureDebutStr: string,
  toleranceMinutes: number
): { enRetard: boolean; minutesRetard: number } {
  const [hh, mm] = heureDebutStr.split(":").map(Number);
  const debutAttendu = new Date(heureArrivee);
  debutAttendu.setHours(hh || 8, mm || 0, 0, 0);
  const limite = new Date(debutAttendu.getTime() + toleranceMinutes * 60000);
  if (heureArrivee.getTime() > limite.getTime()) {
    const diff = Math.round((heureArrivee.getTime() - debutAttendu.getTime()) / 60000);
    return { enRetard: true, minutesRetard: diff };
  }
  return { enRetard: false, minutesRetard: 0 };
}

