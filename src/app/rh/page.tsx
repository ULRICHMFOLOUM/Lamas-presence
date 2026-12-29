"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  History,
  Lock,
  Pencil,
  Search,
  ShieldAlert,
  Timer,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { calculerDureeMinutes, formatDateFr, formatDuree, formatHeure } from "@/lib/utils";
import { ShimmerButton } from "@/components/ui/magic-aceternity";

interface RhPointage {
  id: number;
  datePointage: string;
  heureArrivee: string;
  heureDepart: string | null;
  statut: string;
  enRetard: boolean;
  minutesRetard: number;
  methode: string;
  employe: {
    id: number;
    matricule: string;
    nom: string;
    prenom: string;
    service?: { nom: string } | null;
  };
  corrections: Array<{ id: number; motif: string; dateCorrection: string }>;
}

interface AbsentRow {
  id: number;
  matricule: string;
  nom: string;
  prenom: string;
  poste: string;
  service: string;
  horaire: string;
}

interface CorrectionAuditRow {
  id: number;
  motif: string;
  dateCorrection: string;
  utilisateur: { name: string | null; email: string };
  pointage: {
    id: number;
    employe: { matricule: string; nom: string; prenom: string };
  };
}

interface RhConge {
  id: number;
  dateDebut: string;
  dateFin: string;
  motif: string;
  type: string;
  statut: string;
  employe: {
    matricule: string;
    nom: string;
    prenom: string;
    service?: { nom: string } | null;
  };
}

interface RapportArchiveRow {
  id: number;
  type: string;
  periodeDebut: string;
  periodeFin: string;
  portee: string;
  moisCle: string | null;
  version: number;
  cloture: boolean;
  auteurNom: string;
  donneesJson: string;
  createdAt: string;
}

function toTimeInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function combineDateAndTime(baseIso: string, timeStr: string): string | null {
  if (!timeStr) return null;
  const base = new Date(baseIso);
  const [hh, mm] = timeStr.split(":").map(Number);
  base.setHours(hh || 0, mm || 0, 0, 0);
  return base.toISOString();
}

async function loadLamasLogoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Logo load failed"));
      img.src = "/logo-lamas.png";
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 240;
    canvas.height = img.naturalHeight || 150;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export default function RhPage() {
  const { data: session, status } = useSession();
  const [pointages, setPointages] = useState<RhPointage[]>([]);
  const [absents, setAbsents] = useState<AbsentRow[]>([]);
  const [corrections, setCorrections] = useState<CorrectionAuditRow[]>([]);
  const [presentsJour, setPresentsJour] = useState(0);
  const [jourFerieNom, setJourFerieNom] = useState<string | null>(null);
  const [conges, setConges] = useState<RhConge[]>([]);
  const [filtre, setFiltre] = useState("");
  const [editTarget, setEditTarget] = useState<RhPointage | null>(null);
  const [editArrivee, setEditArrivee] = useState("");
  const [editDepart, setEditDepart] = useState("");
  const [motifCorrection, setMotifCorrection] = useState("");
  const [newStatut, setNewStatut] = useState("REGULARISE");
  const [banner, setBanner] = useState("");

  // Rapports avancés & Clôture
  const [services, setServices] = useState<Array<{ id: number; nom: string }>>([]);
  const [employes, setEmployes] = useState<Array<{ id: number; matricule: string; nom: string; prenom: string }>>([]);
  const [repType, setRepType] = useState("MENSUEL");
  const [repPortee, setRepPortee] = useState("TOUS");
  const [repServiceId, setRepServiceId] = useState("");
  const [repEmployeId, setRepEmployeId] = useState("");
  const [repDebut, setRepDebut] = useState(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [repFin, setRepFin] = useState(() => new Date().toISOString().slice(0, 10));
  const [repLignes, setRepLignes] = useState<Array<Record<string, unknown>>>([]);
  const [archives, setArchives] = useState<RapportArchiveRow[]>([]);

  const loadRapport = useCallback(async () => {
    const qs = new URLSearchParams({
      type: repType,
      portee: repPortee,
      debut: repDebut,
      fin: repFin,
      ...(repServiceId ? { serviceId: repServiceId } : {}),
      ...(repEmployeId ? { employeId: repEmployeId } : {}),
    });
    const res = await fetch(`/api/rapports?${qs.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setRepLignes(d.lignes || []);
      setArchives(d.archives || []);
    }
  }, [repType, repPortee, repDebut, repFin, repServiceId, repEmployeId]);

  const loadAll = useCallback(async () => {
    const [pRes, cRes, cfgRes, empRes] = await Promise.all([
      fetch("/api/pointage"),
      fetch("/api/conges"),
      fetch("/api/admin/config"),
      fetch("/api/employes"),
    ]);
    if (pRes.ok) {
      const p = await pRes.json();
      setPointages(p.pointages || []);
      setAbsents(p.absentsAujourdhui || []);
      setCorrections(p.corrections || []);
      setPresentsJour(p.presentsJourCount ?? 0);
      setJourFerieNom(p.jourFerieNom ?? null);
    }
    if (cRes.ok) {
      const c = await cRes.json();
      setConges(c.conges || []);
    }
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      setServices(cfg.services || []);
    }
    if (empRes.ok) {
      const e = await empRes.json();
      setEmployes(e.employes || []);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      loadAll();
      loadRapport();
    }
  }, [status, loadAll, loadRapport]);

  const filtered = pointages.filter((p) => {
    const q = filtre.trim().toLowerCase();
    if (!q) return true;
    return (
      p.employe.nom.toLowerCase().includes(q) ||
      p.employe.prenom.toLowerCase().includes(q) ||
      p.employe.matricule.toLowerCase().includes(q) ||
      p.statut.toLowerCase().includes(q)
    );
  });

  async function exportRapportRowsPDF(rows: Array<Record<string, unknown>>, title: string) {
    const doc = new jsPDF();
    const logoDataUrl = await loadLamasLogoDataUrl();

    // En-tête officiel LAMAS avec logo
    if (logoDataUrl) {
      doc.addImage(logoDataUrl, "PNG", 14, 10, 28, 17);
    }

    const textStartX = logoDataUrl ? 46 : 14;
    doc.setFontSize(15);
    doc.setTextColor(0, 24, 230);
    doc.text(title, textStartX, 16);

    doc.setFontSize(9);
    doc.setTextColor(29, 29, 31);
    doc.text("LAMAS · Satisfaction Guaranteed · Système Biométrique TATVIK TMF20", textStartX, 22);

    doc.setFontSize(8.5);
    doc.setTextColor(95);
    doc.text(
      `Période : ${repDebut} → ${repFin} | Portée : ${repPortee} | Généré le ${new Date().toLocaleString("fr-FR")}`,
      textStartX,
      27
    );

    // Ligne tricolore Bleu / Rouge LAMAS
    doc.setDrawColor(0, 24, 230);
    doc.setLineWidth(0.9);
    doc.line(14, 31, 130, 31);
    doc.setDrawColor(225, 6, 0);
    doc.line(130, 31, 196, 31);

    const headers = rows.length ? Object.keys(rows[0]) : ["Info"];
    const body = rows.length
      ? rows.map((r) => headers.map((h) => String(r[h] ?? "—")))
      : [["Aucune donnée sur cette période"]];

    autoTable(doc, {
      startY: 36,
      head: [headers],
      body,
      theme: "striped",
      headStyles: { fillColor: [0, 24, 230], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 245, 247] },
      styles: { fontSize: 8, cellPadding: 3 },
      didDrawPage: (data) => {
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(120);
        doc.text(
          `LAMAS Présences — Page ${data.pageNumber} / ${pageCount}`,
          14,
          doc.internal.pageSize.getHeight() - 8
        );
      },
    });

    doc.save(`LAMAS-${repType}-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  function exportRapportRowsExcel(rows: Array<Record<string, unknown>>, name: string) {
    const wb = XLSX.utils.book_new();
    const headerSheet = XLSX.utils.aoa_to_sheet([
      ["LAMAS — Satisfaction Guaranteed (Système Biométrique TATVIK TMF20)"],
      [`Rapport : ${repType}`, `Période : ${repDebut} → ${repFin}`, `Portée : ${repPortee}`],
      [`Généré le : ${new Date().toLocaleString("fr-FR")}`],
      [],
    ]);
    XLSX.utils.sheet_add_json(headerSheet, rows, { origin: "A5" });
    XLSX.utils.book_append_sheet(wb, headerSheet, "Rapport LAMAS");
    XLSX.writeFile(wb, `${name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function cloturerMois() {
    const moisCle = repDebut.slice(0, 7);
    const res = await fetch("/api/rapports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "MENSUEL",
        portee: "TOUS",
        moisCle,
        cloture: true,
        periodeDebut: `${moisCle}-01`,
        periodeFin: repFin,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBanner(`Mois ${moisCle} clôturé ! Archive v${data.archive.version} enregistrée.`);
      loadRapport();
    }
  }

  async function submitRegularisation(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const res = await fetch("/api/regularisation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pointageId: editTarget.id,
        motif: motifCorrection,
        statut: newStatut,
        heureArrivee: combineDateAndTime(editTarget.datePointage, editArrivee),
        heureDepart: combineDateAndTime(editTarget.datePointage, editDepart),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBanner(data.message || "Pointage régularisé et tracé dans la table Correction.");
      setEditTarget(null);
      setMotifCorrection("");
      loadAll();
      loadRapport();
    }
  }

  async function updateConge(id: number, statut: "APPROUVE" | "REFUSE") {
    const res = await fetch("/api/conges", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, statut }),
    });
    if (res.ok) {
      setBanner(`Demande de congé mise à jour : ${statut}`);
      loadAll();
    }
  }

  if (status === "loading") {
    return (
      <div className="p-16 text-center text-sm font-semibold text-[#6E6E73]">
        Chargement de l&apos;Espace RH...
      </div>
    );
  }

  if (!session?.user || !["RESPONSABLE_RH", "ADMINISTRATEUR"].includes(session.user.role)) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="apple-card rounded-[28px] p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#E10600]" strokeWidth={1.6} />
          <h1 className="mt-4 text-xl font-bold text-[#1D1D1F]">Accès Responsable RH requis</h1>
          <p className="mt-2 text-xs text-[#6E6E73]">
            Connectez-vous avec un compte Responsable RH ou Administrateur.
          </p>
          <Link href="/login" className="mt-6 inline-block">
            <ShimmerButton>Se connecter</ShimmerButton>
          </Link>
        </div>
      </div>
    );
  }

  const nbRetards = pointages.filter((p) => p.enRetard).length;
  const nbARegulariser = pointages.filter((p) => p.statut === "A_REGULARISER").length;
  const nbCongesAttente = conges.filter((c) => c.statut === "EN_ATTENTE").length;

  return (
    <div className="min-h-[calc(100vh-130px)] bg-[#F5F5F7] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-semibold text-[#E10600]">
              Espace Responsable RH · LAMAS
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-3xl">
              Présences, Régularisations, Rapports &amp; Clôture
            </h1>
          </div>
          {jourFerieNom && (
            <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold text-[#0018E6]">
              Jour férié : {jourFerieNom}
            </span>
          )}
        </div>

        {/* KPIs RH */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              <span>Présents aujourd&apos;hui</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#1D1D1F]">{presentsJour}</div>
          </div>
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <UserX className="h-4 w-4 text-[#E10600]" />
              <span>Absents du jour</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#E10600]">{absents.length}</div>
          </div>
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <Timer className="h-4 w-4 text-[#E10600]" />
              <span>Retards / À régulariser</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#1D1D1F]">
              {nbRetards} <span className="text-base text-[#E10600]">({nbARegulariser})</span>
            </div>
          </div>
          <div className="apple-card rounded-[24px] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6E73]">
              <CalendarDays className="h-4 w-4 text-[#0018E6]" />
              <span>Congés en attente</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#0018E6]">{nbCongesAttente}</div>
          </div>
        </div>

        {banner && (
          <div className="flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-[#0018E6]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{banner}</span>
          </div>
        )}

        {/* Section Générateur de Rapports & Clôture Mensuelle */}
        <div className="apple-card rounded-[28px] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                Générateur de Rapports &amp; Clôture Mensuelle
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportRapportRowsPDF(repLignes, `LAMAS — Rapport ${repType}`)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E10600] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Exporter PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportRapportRowsExcel(repLignes, `LAMAS-${repType}`)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0018E6] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Exporter Excel</span>
              </button>
              <button
                type="button"
                onClick={cloturerMois}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Clôturer le mois (Archiver)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <select
              value={repType}
              onChange={(e) => setRepType(e.target.value)}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold"
            >
              <option value="JOURNALIER">Journalier</option>
              <option value="HEBDOMADAIRE">Hebdomadaire</option>
              <option value="MENSUEL">Mensuel</option>
              <option value="INDIVIDUEL">Individuel</option>
              <option value="GLOBAL">Global / Service</option>
              <option value="ANOMALIES">Anomalies</option>
            </select>

            <select
              value={repPortee}
              onChange={(e) => setRepPortee(e.target.value)}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold"
            >
              <option value="TOUS">Tous les employés</option>
              <option value="SERVICE">Un service</option>
              <option value="EMPLOYE">Un employé</option>
            </select>

            {repPortee === "SERVICE" && (
              <select
                value={repServiceId}
                onChange={(e) => setRepServiceId(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              >
                <option value="">-- Service --</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom}
                  </option>
                ))}
              </select>
            )}

            {repPortee === "EMPLOYE" && (
              <select
                value={repEmployeId}
                onChange={(e) => setRepEmployeId(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              >
                <option value="">-- Employé --</option>
                {employes.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.matricule} — {e.prenom} {e.nom}
                  </option>
                ))}
              </select>
            )}

            <input
              type="date"
              value={repDebut}
              onChange={(e) => setRepDebut(e.target.value)}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={repFin}
              onChange={(e) => setRepFin(e.target.value)}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            />

            <button
              type="button"
              onClick={loadRapport}
              className="rounded-full border border-[#0018E6] bg-blue-50 px-4 py-2 text-xs font-semibold text-[#0018E6] cursor-pointer"
            >
              Actualiser l&apos;aperçu
            </button>
          </div>

          {/* Aperçu du rapport */}
          <div className="overflow-x-auto rounded-2xl border border-black/[0.06] bg-[#FAFAFA] p-3">
            {repLignes.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#6E6E73]">
                Aucune donnée sur cette période / portée.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[#6E6E73]">
                    {Object.keys(repLignes[0]).map((col) => (
                      <th key={col} className="py-2 pr-3 capitalize">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04]">
                  {repLignes.slice(0, 12).map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="py-2 pr-3 text-[#1D1D1F]">
                          {String(val ?? "—")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Historique des rapports archivés (v1, v2...) */}
          {archives.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1D1D1F]">
                <Archive className="h-4 w-4 text-[#0018E6]" />
                <span>Historique des Rapports Archivés &amp; Clôturés</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {archives.map((arc) => (
                  <div
                    key={arc.id}
                    className="flex items-center justify-between rounded-2xl border border-black/[0.06] bg-[#F5F5F7] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#1D1D1F]">
                        {arc.type} {arc.moisCle ? `(${arc.moisCle})` : ""} ·{" "}
                        <span className="text-[#0018E6]">v{arc.version}</span>
                      </div>
                      <div className="text-[10px] text-[#6E6E73]">
                        {arc.auteurNom} · {formatDateFr(arc.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        exportRapportRowsPDF(
                          JSON.parse(arc.donneesJson || "[]"),
                          `Archive ${arc.type} ${arc.moisCle || ""} v${arc.version}`
                        )
                      }
                      className="rounded-full bg-white px-3 py-1 text-[10px] font-semibold text-[#E10600] ring-1 ring-black/[0.08] cursor-pointer"
                    >
                      Télécharger PDF
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Absents du jour */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserX className="h-5 w-5 text-[#E10600]" />
              <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                Absents du jour (jours travaillés uniquement, hors congés approuvés)
              </h2>
            </div>
            <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-[#E10600]">
              {absents.length} absent(s)
            </span>
          </div>
          {absents.length === 0 ? (
            <p className="rounded-2xl bg-[#F5F5F7] p-4 text-xs font-medium text-emerald-700">
              Aucune absence injustifiée détectée aujourd&apos;hui.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {absents.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-2xl border border-red-100 bg-red-50/40 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1D1D1F]">
                      {a.prenom} {a.nom}
                    </div>
                    <div className="text-[11px] text-[#6E6E73]">
                      {a.matricule} · {a.service}
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#E10600] ring-1 ring-red-200">
                    {a.horaire}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Table des présences */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                Consulter &amp; Régulariser les Présences
              </h2>
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#86868B]" />
              <input
                type="text"
                placeholder="Filtrer par nom, matricule, statut..."
                value={filtre}
                onChange={(e) => setFiltre(e.target.value)}
                className="w-full rounded-full border border-black/[0.08] bg-[#FAFAFA] pl-9 pr-4 py-2 text-xs font-medium outline-none focus:border-[#0018E6] focus:bg-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.06] text-[#6E6E73]">
                  <th className="py-3 pr-3">Employé</th>
                  <th className="py-3 pr-3">Service</th>
                  <th className="py-3 pr-3">Date</th>
                  <th className="py-3 pr-3">Arrivée</th>
                  <th className="py-3 pr-3">Départ</th>
                  <th className="py-3 pr-3">Durée</th>
                  <th className="py-3 pr-3">Statut</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F5F5F7]/60">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-[#1D1D1F]">
                        {p.employe.prenom} {p.employe.nom}
                      </div>
                      <div className="text-[10px] text-[#86868B]">{p.employe.matricule}</div>
                    </td>
                    <td className="py-3 pr-3 text-[#424245]">{p.employe.service?.nom || "Général"}</td>
                    <td className="py-3 pr-3">{formatDateFr(p.datePointage)}</td>
                    <td className="py-3 pr-3 font-mono">{formatHeure(p.heureArrivee)}</td>
                    <td className="py-3 pr-3 font-mono">{formatHeure(p.heureDepart)}</td>
                    <td className="py-3 pr-3 font-semibold">
                      {formatDuree(calculerDureeMinutes(p.heureArrivee, p.heureDepart))}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          p.enRetard || p.statut === "A_REGULARISER"
                            ? "bg-red-50 text-[#E10600]"
                            : p.statut === "REGULARISE"
                              ? "bg-blue-50 text-[#0018E6]"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {(p.enRetard || p.statut === "A_REGULARISER") && (
                          <AlertTriangle className="h-2.5 w-2.5" />
                        )}
                        {p.statut === "A_REGULARISER"
                          ? "À régulariser"
                          : p.enRetard
                            ? `RETARD (+${p.minutesRetard}m)`
                            : p.statut}
                      </span>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(p);
                          setEditArrivee(toTimeInputValue(p.heureArrivee));
                          setEditDepart(toTimeInputValue(p.heureDepart));
                          setNewStatut("REGULARISE");
                          setMotifCorrection("");
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0018E6] transition hover:bg-[#0018E6] hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Régulariser</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal de régularisation */}
        {editTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
            <form
              onSubmit={submitRegularisation}
              className="w-full max-w-md space-y-4 rounded-[28px] border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#1D1D1F]">
                  Régulariser le pointage #{editTarget.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-full p-1 text-[#6E6E73] hover:bg-[#F5F5F7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-[#6E6E73]">
                Employé :{" "}
                <strong className="text-[#1D1D1F]">
                  {editTarget.employe.prenom} {editTarget.employe.nom}
                </strong>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Heure Arrivée</label>
                  <input
                    type="time"
                    value={editArrivee}
                    onChange={(e) => setEditArrivee(e.target.value)}
                    className="w-full rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Heure Départ</label>
                  <input
                    type="time"
                    value={editDepart}
                    onChange={(e) => setEditDepart(e.target.value)}
                    className="w-full rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Nouveau Statut</label>
                <select
                  value={newStatut}
                  onChange={(e) => setNewStatut(e.target.value)}
                  className="w-full rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold"
                >
                  <option value="REGULARISE">REGULARISE (Retard annulé / oubli corrigé)</option>
                  <option value="PRESENT">PRESENT</option>
                  <option value="SORTIE_TERMINEE">SORTIE_TERMINEE</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Motif obligatoire (Traçabilité UML)
                </label>
                <textarea
                  required
                  rows={3}
                  value={motifCorrection}
                  onChange={(e) => setMotifCorrection(e.target.value)}
                  placeholder="Ex: Départ oublié / Mission extérieure validée"
                  className="w-full rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-full border border-black/[0.1] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0018E6] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Journal d'audit des Corrections */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-5 w-5 text-[#0018E6]" />
            <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
              Journal des Régularisations (Ancienne valeur conservée)
            </h2>
          </div>
          {corrections.length === 0 ? (
            <p className="rounded-2xl bg-[#F5F5F7] p-4 text-xs text-[#6E6E73]">
              Aucune régularisation enregistrée pour le moment.
            </p>
          ) : (
            <div className="space-y-2.5">
              {corrections.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.05] bg-[#FAFAFA] px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#1D1D1F]">
                      {c.pointage.employe.prenom} {c.pointage.employe.nom} ({c.pointage.employe.matricule})
                    </span>
                    <span className="mx-2 text-black/20">·</span>
                    <span className="font-medium text-[#0018E6]">{c.motif}</span>
                  </div>
                  <div className="text-[11px] text-[#6E6E73]">
                    Par {c.utilisateur.name || c.utilisateur.email} · {formatDateFr(c.dateCorrection)}{" "}
                    {formatHeure(c.dateCorrection)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Congés */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="mb-5 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[#E10600]" />
            <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
              Gérer les Congés &amp; Missions
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {conges.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-black/[0.06] bg-[#FAFAFA] p-4 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-[#1D1D1F]">
                  <span>
                    {c.employe.prenom} {c.employe.nom}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] ring-1 ring-black/[0.06]">
                    {c.type}
                  </span>
                </div>
                <p className="mt-1.5 text-[#424245]">{c.motif}</p>
                <p className="mt-1 text-[11px] text-[#86868B]">
                  {formatDateFr(c.dateDebut)} → {formatDateFr(c.dateFin)}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-semibold text-[#0018E6]">Statut : {c.statut}</span>
                  {c.statut === "EN_ATTENTE" && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateConge(c.id, "APPROUVE")}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        Valider
                      </button>
                      <button
                        type="button"
                        onClick={() => updateConge(c.id, "REFUSE")}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E10600] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        Refuser
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
