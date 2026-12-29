"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  CalendarPlus,
  Clock,
  Fingerprint,
  History,
  KeyRound,
  Lock,
  Send,
  Timer,
} from "lucide-react";
import { calculerDureeMinutes, formatDateFr, formatDuree, formatHeure } from "@/lib/utils";
import { ShimmerButton } from "@/components/ui/magic-aceternity";

interface PointageRow {
  id: number;
  datePointage: string;
  heureArrivee: string;
  heureDepart: string | null;
  statut: string;
  enRetard: boolean;
  minutesRetard: number;
  methode: string;
}

interface CongeRow {
  id: number;
  dateDebut: string;
  dateFin: string;
  motif: string;
  type: string;
  statut: string;
}

export default function EmployePage() {
  const { data: session, status } = useSession();
  const [pointages, setPointages] = useState<PointageRow[]>([]);
  const [conges, setConges] = useState<CongeRow[]>([]);
  const [type, setType] = useState("CONGE");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [motif, setMotif] = useState("");
  const [msg, setMsg] = useState("");

  const loadData = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([fetch("/api/pointage"), fetch("/api/conges")]);
    if (pRes.ok) {
      const pData = await pRes.json();
      setPointages(pData.pointages || []);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setConges(cData.conges || []);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") loadData();
  }, [status, loadData]);

  async function submitConge(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/conges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, dateDebut, dateFin, motif }),
    });
    if (res.ok) {
      setMotif("");
      setDateDebut("");
      setDateFin("");
      setMsg("Demande envoyée au Responsable RH.");
      loadData();
    } else {
      const d = await res.json();
      setMsg(d.error || "Erreur lors de l'envoi");
    }
  }

  if (status === "loading") {
    return (
      <div className="p-16 text-center text-sm font-semibold text-[#6E6E73]">
        Chargement de votre espace personnel...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="apple-card rounded-[28px] p-8">
          <Lock className="mx-auto h-10 w-10 text-[#0018E6]" strokeWidth={1.6} />
          <h1 className="mt-4 text-xl font-bold text-[#1D1D1F]">Connexion requise</h1>
          <p className="mt-2 text-xs text-[#6E6E73]">
            Authentifiez-vous pour consulter votre historique de pointage.
          </p>
          <Link href="/login" className="mt-6 inline-block">
            <ShimmerButton>Se connecter</ShimmerButton>
          </Link>
        </div>
      </div>
    );
  }

  const totalMinutes = pointages.reduce(
    (sum, p) => sum + calculerDureeMinutes(p.heureArrivee, p.heureDepart),
    0
  );
  const nbRetards = pointages.filter((p) => p.enRetard).length;

  return (
    <div className="min-h-[calc(100vh-130px)] bg-[#F5F5F7] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0018E6]">
              Espace Employé · {session.user.matricule || "Compte Web/Google"}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-3xl">
              Bonjour, {session.user.name}
            </h1>
          </div>
          <Link href="/pointer">
            <ShimmerButton background="linear-gradient(135deg, #E10600 0%, #B80000 100%)">
              <Fingerprint className="h-4 w-4" />
              <span>Pointer maintenant</span>
            </ShimmerButton>
          </Link>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <History className="h-4 w-4 text-[#0018E6]" />
              <span>Sessions enregistrées</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#1D1D1F]">{pointages.length}</div>
          </div>
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <Clock className="h-4 w-4 text-[#0018E6]" />
              <span>Cumul heures travaillées</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#0018E6]">{formatDuree(totalMinutes)}</div>
          </div>
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <Timer className="h-4 w-4 text-[#E10600]" />
              <span>Retards signalés</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#E10600]">{nbRetards}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 apple-card rounded-[28px] p-6">
            <h2 className="mb-5 text-lg font-bold tracking-tight text-[#1D1D1F]">
              Historique des Pointages
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[#6E6E73]">
                    <th className="py-3 pr-3">Date</th>
                    <th className="py-3 pr-3">Arrivée</th>
                    <th className="py-3 pr-3">Départ</th>
                    <th className="py-3 pr-3">Durée</th>
                    <th className="py-3 pr-3">Méthode</th>
                    <th className="py-3">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04]">
                  {pointages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#6E6E73]">
                        Aucun pointage trouvé pour votre profil.
                      </td>
                    </tr>
                  ) : (
                    pointages.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F5F5F7]/60">
                        <td className="py-3 pr-3 font-semibold">{formatDateFr(p.datePointage)}</td>
                        <td className="py-3 pr-3 font-mono">{formatHeure(p.heureArrivee)}</td>
                        <td className="py-3 pr-3 font-mono">{formatHeure(p.heureDepart)}</td>
                        <td className="py-3 pr-3 font-semibold">
                          {formatDuree(calculerDureeMinutes(p.heureArrivee, p.heureDepart))}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex items-center gap-1 text-[#424245]">
                            {p.methode === "CODE_SECOURS" ? (
                              <>
                                <KeyRound className="h-3 w-3 text-[#E10600]" />
                                Secours
                              </>
                            ) : (
                              <>
                                <Fingerprint className="h-3 w-3 text-[#0018E6]" />
                                TMF20
                              </>
                            )}
                          </span>
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              p.enRetard
                                ? "bg-red-50 text-[#E10600]"
                                : p.statut === "REGULARISE"
                                  ? "bg-blue-50 text-[#0018E6]"
                                  : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {p.enRetard && <AlertTriangle className="h-2.5 w-2.5" />}
                            {p.enRetard ? `Retard (+${p.minutesRetard}m)` : p.statut}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="apple-card rounded-[28px] p-6">
              <div className="mb-4 flex items-center gap-2">
                <CalendarPlus className="h-5 w-5 text-[#0018E6]" />
                <h2 className="text-base font-bold text-[#1D1D1F]">Demander un Congé / Mission</h2>
              </div>
              <form onSubmit={submitConge} className="space-y-3">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold"
                >
                  <option value="CONGE">Congé annuel</option>
                  <option value="MISSION">Mission externe</option>
                  <option value="PERMISSION">Permission exceptionnelle</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
                  />
                  <input
                    type="date"
                    required
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  placeholder="Motif de la demande..."
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
                />
                {msg && <div className="text-xs font-semibold text-[#0018E6]">{msg}</div>}
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0018E6] py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Envoyer au Responsable RH</span>
                </button>
              </form>
            </div>

            <div className="apple-card rounded-[28px] p-6">
              <h3 className="mb-3 text-sm font-bold text-[#1D1D1F]">Mes Demandes</h3>
              <div className="space-y-2.5">
                {conges.length === 0 ? (
                  <p className="text-xs text-[#6E6E73]">Aucune demande enregistrée.</p>
                ) : (
                  conges.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-black/[0.05] bg-[#FAFAFA] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{c.type}</span>
                        <span
                          className={
                            c.statut === "APPROUVE"
                              ? "text-emerald-700"
                              : c.statut === "REFUSE"
                                ? "text-[#E10600]"
                                : "text-[#0018E6]"
                          }
                        >
                          {c.statut}
                        </span>
                      </div>
                      <div className="mt-1 text-[#424245]">{c.motif}</div>
                      <div className="mt-1 text-[10px] text-[#86868B]">
                        {formatDateFr(c.dateDebut)} → {formatDateFr(c.dateFin)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
