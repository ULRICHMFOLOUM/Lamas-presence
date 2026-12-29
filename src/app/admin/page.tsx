"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Building2,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileText,
  Fingerprint,
  KeyRound,
  Plus,
  ScanLine,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Usb,
  UserPlus,
  Users,
} from "lucide-react";
import {
  capturerEmpreinteTMF20,
  detecterTatvikTMF20,
  type TatvikDeviceStatus,
} from "@/lib/tatvik-tmf20";
import { ShimmerButton } from "@/components/ui/magic-aceternity";
import { formatDateFr, formatHeure } from "@/lib/utils";

interface AdminEmploye {
  id: number;
  matricule: string;
  nom: string;
  prenom: string;
  poste: string;
  actif: boolean;
  consentementBiometrie: boolean;
  service?: { id: number; nom: string } | null;
  horaire?: { id: number; nom: string; heureDebut: string; heureFin: string } | null;
  empreintes: Array<{ id: number; doigt: string }>;
}

interface AdminConfigData {
  services: Array<{ id: number; nom: string; _count: { employes: number } }>;
  horaires: Array<{
    id: number;
    nom: string;
    heureDebut: string;
    heureFin: string;
    toleranceMinutes: number;
  }>;
  appareils: Array<{
    id: number;
    nom: string;
    codePoste: string;
    modele: string;
    autorise: boolean;
  }>;
  utilisateurs: Array<{
    id: string;
    email: string;
    name: string | null;
    role: "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE";
    employe?: { id: number; matricule: string; nom: string; prenom: string } | null;
  }>;
  joursFeries: Array<{ id: number; date: string; nom: string }>;
  auditLogs: Array<{
    id: number;
    action: string;
    cible: string;
    details: string | null;
    createdAt: string;
    utilisateur?: { name: string | null; email: string } | null;
  }>;
}

export default function AdminPage() {
  const { data: session, status } = useSession();
  const [employes, setEmployes] = useState<AdminEmploye[]>([]);
  const [config, setConfig] = useState<AdminConfigData | null>(null);
  const [device, setDevice] = useState<TatvikDeviceStatus | null>(null);
  const [banner, setBanner] = useState("");

  const [enrollEmpId, setEnrollEmpId] = useState<number>(0);
  const [enrollDoigt, setEnrollDoigt] = useState("Index droit");
  const [enrollConsent, setEnrollConsent] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  const [matricule, setMatricule] = useState("");
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [poste, setPoste] = useState("");
  const [email, setEmail] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [horaireId, setHoraireId] = useState("");
  const [consentCreate, setConsentCreate] = useState(true);

  const [serviceNom, setServiceNom] = useState("");
  const [ferieNom, setFerieNom] = useState("");
  const [ferieDate, setFerieDate] = useState("");
  const [horaireNom, setHoraireNom] = useState("");
  const [heureDebut, setHeureDebut] = useState("08:00");
  const [heureFin, setHeureFin] = useState("17:00");
  const [tolerance, setTolerance] = useState(15);
  const [appareilNom, setAppareilNom] = useState("");
  const [appareilCode, setAppareilCode] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "SERVICE" | "HORAIRE" | "JOUR_FERIE" | "APPAREIL" | "GABARITS";
    id: number;
    label: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    const [eRes, cRes] = await Promise.all([
      fetch("/api/employes"),
      fetch("/api/admin/config"),
    ]);
    if (eRes.ok) {
      const eData = await eRes.json();
      setEmployes(eData.employes || []);
      if (eData.employes?.length && !enrollEmpId) {
        setEnrollEmpId(eData.employes[0].id);
      }
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setConfig(cData);
    }
  }, [enrollEmpId]);

  useEffect(() => {
    detecterTatvikTMF20().then(setDevice);
    if (status === "authenticated") loadAll();
  }, [status, loadAll]);

  async function handleEnrolement() {
    const target = employes.find((e) => e.id === enrollEmpId);
    if (!target || !device) return;
    setEnrolling(true);
    setBanner("");
    try {
      const cap = await capturerEmpreinteTMF20(device, target.matricule);
      if (!cap.success) {
        setBanner(cap.errorMessage || "Échec capture TMF20");
        return;
      }
      const res = await fetch("/api/enrolement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeId: target.id,
          doigt: enrollDoigt,
          templateData: cap.templateData,
          consentementRecueilli: enrollConsent,
        }),
      });
      const data = await res.json();
      setBanner(res.ok ? data.message : data.error);
      if (res.ok) loadAll();
    } finally {
      setEnrolling(false);
    }
  }

  async function handleTestReconnaissance() {
    const target = employes.find((e) => e.id === enrollEmpId);
    if (!target || !device) return;
    setEnrolling(true);
    setBanner("");
    try {
      const cap = await capturerEmpreinteTMF20(device, target.matricule);
      if (!cap.success) {
        setBanner(cap.errorMessage || "Échec capture test TMF20");
        return;
      }
      const res = await fetch("/api/enrolement", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateData: cap.templateData }),
      });
      const data = await res.json();
      setBanner(data.message || data.error);
    } finally {
      setEnrolling(false);
    }
  }

  async function deleteGabarits(emp: AdminEmploye) {
    const res = await fetch(`/api/enrolement?employeId=${emp.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setBanner(data.message || data.error);
    loadAll();
  }

  async function createEmploye(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/employes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matricule,
        nom,
        prenom,
        poste,
        email,
        serviceId: serviceId || undefined,
        horaireId: horaireId || undefined,
        consentementBiometrie: consentCreate,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMatricule("");
      setNom("");
      setPrenom("");
      setPoste("");
      setEmail("");
      setBanner("Employé et compte créés avec succès.");
      loadAll();
    } else {
      setBanner(data.error);
    }
  }

  async function toggleEmployeActif(emp: AdminEmploye) {
    await fetch("/api/employes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: emp.id, actif: !emp.actif }),
    });
    loadAll();
  }

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "SERVICE", nom: serviceNom }),
    });
    if (res.ok) {
      setServiceNom("");
      setBanner("Service créé avec succès.");
      loadAll();
    }
  }

  async function createJourFerie(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "JOUR_FERIE", nom: ferieNom, date: ferieDate }),
    });
    if (res.ok) {
      setFerieNom("");
      setFerieDate("");
      setBanner("Jour férié ajouté.");
      loadAll();
    }
  }

  async function createHoraire(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "HORAIRE",
        nom: horaireNom,
        heureDebut,
        heureFin,
        toleranceMinutes: tolerance,
      }),
    });
    if (res.ok) {
      setHoraireNom("");
      setBanner("Horaire ajouté avec succès.");
      loadAll();
    }
  }

  async function createAppareil(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "APPAREIL",
        nom: appareilNom,
        codePoste: appareilCode,
      }),
    });
    if (res.ok) {
      setAppareilNom("");
      setAppareilCode("");
      setBanner("Borne TATVIK TMF20 autorisée.");
      loadAll();
    }
  }

  async function toggleAppareil(id: number, autorise: boolean) {
    await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "APPAREIL", id, autorise: !autorise }),
    });
    loadAll();
  }

  async function executeConfirmedDelete() {
    if (!confirmDelete) return;
    if (confirmDelete.kind === "GABARITS") {
      const res = await fetch(`/api/enrolement?employeId=${confirmDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      setBanner(data.message || data.error);
      setConfirmDelete(null);
      loadAll();
      return;
    }

    const res = await fetch(
      `/api/admin/config?entity=${confirmDelete.kind}&id=${confirmDelete.id}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBanner(`« ${confirmDelete.label} » supprimé avec succès.`);
      setConfirmDelete(null);
      loadAll();
    } else {
      const data = await res.json();
      setBanner(data.error || "Impossible de supprimer cet élément.");
      setConfirmDelete(null);
    }
  }

  async function updateUserRole(id: string, role: string) {
    const res = await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "UTILISATEUR_ROLE", id, role }),
    });
    if (res.ok) {
      setBanner(`Rôle utilisateur mis à jour vers ${role}.`);
      loadAll();
    }
  }

  async function linkUserToEmploye(utilisateurId: string, empIdStr: string) {
    const res = await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "UTILISATEUR_EMPLOYE",
        utilisateurId,
        employeId: empIdStr ? Number(empIdStr) : null,
      }),
    });
    if (res.ok) {
      setBanner("Liaison compte utilisateur ↔ employé mise à jour.");
      loadAll();
    }
  }

  if (status === "loading") {
    return (
      <div className="p-16 text-center text-sm font-semibold text-[#6E6E73]">
        Chargement de l&apos;Administration...
      </div>
    );
  }

  if (!session?.user || session.user.role !== "ADMINISTRATEUR") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="apple-card rounded-[28px] p-8">
          <Settings className="mx-auto h-10 w-10 text-[#0018E6]" strokeWidth={1.6} />
          <h1 className="mt-4 text-xl font-bold text-[#1D1D1F]">Accès Administrateur requis</h1>
          <p className="mt-2 text-xs text-[#6E6E73]">
            Connectez-vous avec le compte Administrateur (`admin@lamas.com`).
          </p>
          <Link href="/login" className="mt-6 inline-block">
            <ShimmerButton>Se connecter</ShimmerButton>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-130px)] bg-[#F5F5F7] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0018E6]">
              Espace Administrateur · LAMAS
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-3xl">
              Enrôlement TMF20, Employés, Jours Fériés &amp; Audit
            </h1>
          </div>
          <Link
            href="/rh"
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] shadow-2xs transition hover:border-[#0018E6] hover:text-[#0018E6]"
          >
            <FileText className="h-3.5 w-3.5 text-[#0018E6]" />
            <span>Consulter les Rapports RH</span>
          </Link>
        </div>

        {banner && (
          <div className="flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-[#0018E6]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{banner}</span>
          </div>
        )}

        {/* Section 1 : Enrôlement TATVIK TMF20 + Consentement + Test */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#0018E6]">
                <Fingerprint className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1D1D1F]">
                  Enrôler &amp; Tester une Empreinte sur TATVIK TMF20
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  Consentement requis · Prévoir un 2e doigt en réserve · Gabarit AES-256-GCM ({device?.info})
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[11px] font-semibold text-[#E10600]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Aucune image brute stockée</span>
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select
              value={enrollEmpId}
              onChange={(e) => setEnrollEmpId(Number(e.target.value))}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2.5 text-xs font-semibold"
            >
              {employes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.matricule} — {e.prenom} {e.nom}
                </option>
              ))}
            </select>

            <select
              value={enrollDoigt}
              onChange={(e) => setEnrollDoigt(e.target.value)}
              className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2.5 text-xs font-semibold"
            >
              <option value="Index droit">Index droit (Principal)</option>
              <option value="Pouce droit">Pouce droit (Réserve)</option>
              <option value="Index gauche">Index gauche (Réserve)</option>
              <option value="Pouce gauche">Pouce gauche (Réserve)</option>
            </select>

            <ShimmerButton
              type="button"
              onClick={handleEnrolement}
              disabled={enrolling}
              className="py-2.5 text-xs"
            >
              <ScanLine className="h-4 w-4" />
              <span>{enrolling ? "Capture..." : "Capturer & Enrôler"}</span>
            </ShimmerButton>

            <button
              type="button"
              onClick={handleTestReconnaissance}
              disabled={enrolling}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#0018E6]/30 bg-blue-50/60 px-4 py-2.5 text-xs font-semibold text-[#0018E6] transition hover:bg-[#0018E6] hover:text-white cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Test Reconnaissance</span>
            </button>
          </div>

          <label className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#424245]">
            <input
              type="checkbox"
              checked={enrollConsent}
              onChange={(e) => setEnrollConsent(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0018E6]"
            />
            <span>Consentement biométrique informé recueilli auprès de l&apos;employé</span>
          </label>
        </div>

        {/* Section 2 : Employés + Suppression gabarits au départ */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form onSubmit={createEmploye} className="lg:col-span-4 space-y-3 apple-card rounded-[28px] p-6">
            <div className="mb-1 flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-lg font-bold text-[#1D1D1F]">Nouvel Employé</h2>
            </div>
            <input
              type="text"
              required
              placeholder="Matricule (ex: LAM-005)"
              value={matricule}
              onChange={(e) => setMatricule(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Prénom"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Nom"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Poste occupé"
              value={poste}
              onChange={(e) => setPoste(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            />
            <input
              type="email"
              placeholder="Email compte (ou Gmail pour Google Auth)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            />
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            >
              <option value="">-- Service --</option>
              {config?.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom}
                </option>
              ))}
            </select>
            <select
              value={horaireId}
              onChange={(e) => setHoraireId(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
            >
              <option value="">-- Horaire --</option>
              {config?.horaires.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nom} ({h.heureDebut}-{h.heureFin})
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs text-[#424245]">
              <input
                type="checkbox"
                checked={consentCreate}
                onChange={(e) => setConsentCreate(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0018E6]"
              />
              <span>Consentement biométrique signé</span>
            </label>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0018E6] py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Créer l&apos;Employé</span>
            </button>
          </form>

          <div className="lg:col-span-8 apple-card rounded-[28px] p-6 overflow-x-auto">
            <div className="mb-4 flex items-center gap-2">
              <Users className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-lg font-bold text-[#1D1D1F]">
                Liste des Employés ({employes.length})
              </h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.06] text-[#6E6E73]">
                  <th className="py-2 pr-3">Matricule</th>
                  <th className="py-2 pr-3">Nom</th>
                  <th className="py-2 pr-3">Service</th>
                  <th className="py-2 pr-3">Empreintes</th>
                  <th className="py-2">Statut / Départ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04]">
                {employes.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-2.5 pr-3 font-bold text-[#0018E6]">{emp.matricule}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#1D1D1F]">
                        {emp.prenom} {emp.nom}
                      </div>
                      <div className="text-[10px] text-[#86868B]">{emp.poste}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-[#424245]">{emp.service?.nom || "—"}</td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {emp.empreintes.length > 0
                        ? `${emp.empreintes.length} enrôlée(s)`
                        : "Aucune"}
                    </td>
                    <td className="py-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleEmployeActif(emp)}
                        className={`rounded-full px-3 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          emp.actif
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-[#E10600]"
                        }`}
                      >
                        {emp.actif ? "Actif" : "Désactivé"}
                      </button>
                      {emp.empreintes.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              kind: "GABARITS",
                              id: emp.id,
                              label: `Gabarits de ${emp.prenom} ${emp.nom} (${emp.matricule})`,
                            })
                          }
                          title="Supprimer les gabarits biométriques (départ employé)"
                          className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#E10600] hover:bg-[#E10600] hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                          <span>Gabarits</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3 : Services, Horaires, Jours fériés & Appareils */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="apple-card rounded-[28px] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-base font-bold text-[#1D1D1F]">Services</h2>
            </div>
            <form onSubmit={createService} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Nom du service"
                value={serviceNom}
                onChange={(e) => setServiceNom(e.target.value)}
                className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-full bg-[#0018E6] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                +
              </button>
            </form>
            <div className="space-y-1.5">
              {config?.services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[#1D1D1F] truncate">{s.nom}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#0018E6] font-semibold">{s._count.employes}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ kind: "SERVICE", id: s.id, label: `Service : ${s.nom}` })
                      }
                      title="Supprimer ce service"
                      className="rounded-full p-1 text-[#E10600] hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="apple-card rounded-[28px] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#0018E6]" />
              <h2 className="text-base font-bold text-[#1D1D1F]">Horaires</h2>
            </div>
            <form onSubmit={createHoraire} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Nom horaire"
                value={horaireNom}
                onChange={(e) => setHoraireNom(e.target.value)}
                className="col-span-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={heureDebut}
                onChange={(e) => setHeureDebut(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                value={heureFin}
                onChange={(e) => setHeureFin(e.target.value)}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                min={0}
                max={120}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-full bg-[#0018E6] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Ajouter
              </button>
            </form>
            <div className="space-y-1.5">
              {config?.horaires.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[11px]"
                >
                  <span className="font-semibold text-[#1D1D1F] truncate">{h.nom}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[#0018E6]">
                      {h.heureDebut} (±{h.toleranceMinutes}m)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ kind: "HORAIRE", id: h.id, label: `Horaire : ${h.nom}` })
                      }
                      title="Supprimer cet horaire"
                      className="rounded-full p-1 text-[#E10600] hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="apple-card rounded-[28px] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarOff className="h-5 w-5 text-[#E10600]" />
              <h2 className="text-base font-bold text-[#1D1D1F]">Jours Fériés</h2>
            </div>
            <form onSubmit={createJourFerie} className="space-y-2">
              <input
                type="date"
                required
                value={ferieDate}
                onChange={(e) => setFerieDate(e.target.value)}
                className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Nom (ex: Fête Nationale)"
                  value={ferieNom}
                  onChange={(e) => setFerieNom(e.target.value)}
                  className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#E10600] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  +
                </button>
              </div>
            </form>
            <div className="space-y-1.5">
              {config?.joursFeries.map((jf) => (
                <div
                  key={jf.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[11px]"
                >
                  <span className="font-semibold text-[#1D1D1F] truncate">{jf.nom}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[#E10600] font-semibold">{formatDateFr(jf.date)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "JOUR_FERIE",
                          id: jf.id,
                          label: `Jour férié : ${jf.nom}`,
                        })
                      }
                      title="Supprimer ce jour férié"
                      className="rounded-full p-1 text-[#E10600] hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="apple-card rounded-[28px] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Usb className="h-5 w-5 text-[#E10600]" />
              <h2 className="text-base font-bold text-[#1D1D1F]">Appareils TMF20</h2>
            </div>
            <form onSubmit={createAppareil} className="space-y-2">
              <input
                type="text"
                required
                placeholder="Nom du poste"
                value={appareilNom}
                onChange={(e) => setAppareilNom(e.target.value)}
                className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="TATVIK-TMF20-03"
                value={appareilCode}
                onChange={(e) => setAppareilCode(e.target.value)}
                className="w-full rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#E10600] py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Autoriser un Lecteur
              </button>
            </form>
            <div className="space-y-1.5">
              {config?.appareils.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[11px]"
                >
                  <div className="truncate pr-1">
                    <div className="font-semibold text-[#1D1D1F] truncate">{a.codePoste}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAppareil(a.id, a.autorise)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        a.autorise
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-[#E10600]"
                      }`}
                    >
                      {a.autorise ? "Autorisé" : "Bloqué"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "APPAREIL",
                          id: a.id,
                          label: `Appareil : ${a.codePoste}`,
                        })
                      }
                      title="Supprimer cet appareil"
                      className="rounded-full p-1 text-[#E10600] hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 4 : Comptes Utilisateurs & Liaison Google Auth */}
        <div className="apple-card rounded-[28px] p-6 overflow-x-auto">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#0018E6]" />
            <h2 className="text-lg font-bold text-[#1D1D1F]">
              Gérer les Comptes &amp; Liaisons Google Auth
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] text-[#6E6E73]">
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Nom</th>
                <th className="py-2 pr-3">Rôle UML</th>
                <th className="py-2">Fiche Employé liée</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04]">
              {config?.utilisateurs.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-semibold text-[#1D1D1F]">{u.email}</td>
                  <td className="py-2.5 pr-3 text-[#424245]">{u.name || "—"}</td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={u.role}
                      onChange={(e) => updateUserRole(u.id, e.target.value)}
                      className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="EMPLOYE">EMPLOYE</option>
                      <option value="RESPONSABLE_RH">RESPONSABLE_RH</option>
                      <option value="ADMINISTRATEUR">ADMINISTRATEUR</option>
                    </select>
                  </td>
                  <td className="py-2.5">
                    <select
                      value={u.employe?.id ? String(u.employe.id) : ""}
                      onChange={(e) => linkUserToEmploye(u.id, e.target.value)}
                      className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-xs"
                    >
                      <option value="">-- Non lié --</option>
                      {employes.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.matricule} — {emp.prenom} {emp.nom}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 5 : Journal d'Audit Immuable */}
        <div className="apple-card rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#E10600]" />
              <h2 className="text-lg font-bold text-[#1D1D1F]">
                Journal d&apos;Audit Immuable
              </h2>
            </div>
            <span className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[10px] font-semibold text-[#6E6E73]">
              Lecture seule (non modifiable / non supprimable)
            </span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {config?.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#0018E6] ring-1 ring-black/[0.05]">
                    {log.action}
                  </span>
                  <span className="ml-2 font-semibold text-[#1D1D1F]">{log.cible}</span>
                  {log.details && <span className="ml-2 text-[#6E6E73]">— {log.details}</span>}
                </div>
                <div className="text-[11px] text-[#86868B]">
                  {log.utilisateur?.name || log.utilisateur?.email || "Système"} ·{" "}
                  {formatDateFr(log.createdAt)} {formatHeure(log.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Modal de confirmation de suppression */}
        {confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm space-y-4 rounded-[28px] border border-black/[0.08] bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-[#E10600]">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1D1D1F]">
                    Confirmer la suppression
                  </h3>
                  <p className="text-xs text-[#6E6E73]">
                    Cette action sera enregistrée dans le journal d&apos;audit.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F5F5F7] px-4 py-3 text-xs font-semibold text-[#1D1D1F]">
                {confirmDelete.label}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="rounded-full border border-black/[0.1] px-4 py-2 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedDelete}
                  className="rounded-full bg-[#E10600] px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Supprimer définitivement
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
