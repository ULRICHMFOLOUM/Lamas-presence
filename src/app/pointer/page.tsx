"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CloudOff,
  Fingerprint,
  KeyRound,
  LogOut,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  Usb,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  capturerEmpreinteTMF20,
  detecterTatvikTMF20,
  type TatvikDeviceStatus,
} from "@/lib/tatvik-tmf20";
import { BorderBeam, ShimmerButton } from "@/components/ui/magic-aceternity";
import { formatHeure } from "@/lib/utils";

interface KioskEmploye {
  id: number;
  matricule: string;
  nom: string;
  prenom: string;
  poste: string;
  empreintes: Array<{ id: number; doigt: string }>;
}

interface RecentPointage {
  id: number;
  heureArrivee: string;
  heureDepart: string | null;
  statut: string;
  enRetard: boolean;
  minutesRetard: number;
  methode: string;
  employe: {
    matricule: string;
    nom: string;
    prenom: string;
    service?: { nom: string } | null;
  };
}

interface OfflineEvent {
  clientEventId: string;
  mode: "BIOMETRIE_TMF20" | "CODE_SECOURS";
  templateData?: string;
  matricule?: string;
  codeSecours?: string;
  codePoste: string;
  offlineTimestamp: string;
}

const OFFLINE_QUEUE_KEY = "lamas_offline_queue_v1";

export default function PointerPage() {
  const [device, setDevice] = useState<TatvikDeviceStatus | null>(null);
  const [employes, setEmployes] = useState<KioskEmploye[]>([]);
  const [recent, setRecent] = useState<RecentPointage[]>([]);
  const [selectedMatricule, setSelectedMatricule] = useState("LAM-003");
  const [scanning, setScanning] = useState(false);
  const [showBackupForm, setShowBackupForm] = useState(false);
  const [backupMatricule, setBackupMatricule] = useState("");
  const [backupPin, setBackupPin] = useState("");
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineEvent[]>([]);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    title: string;
    message: string;
  } | null>(null);
  const [nowClock, setNowClock] = useState<string>("");

  const loadKiosk = useCallback(async () => {
    try {
      const res = await fetch("/api/pointage?scope=kiosk");
      if (res.ok) {
        const data = await res.json();
        setRecent(data.recent || []);
        setEmployes(data.employesDemo || []);
      }
    } catch {
      // Hors-ligne
    }
  }, []);

  const probeScanner = useCallback(async () => {
    const status = await detecterTatvikTMF20();
    setDevice(status);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (simulateOffline || typeof navigator !== "undefined" && !navigator.onLine) return;
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return;
    const queue: OfflineEvent[] = JSON.parse(raw);
    if (!queue.length) return;

    const remaining: OfflineEvent[] = [];
    let syncedCount = 0;

    for (const ev of queue) {
      try {
        const res = await fetch("/api/pointage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ev),
        });
        if (res.ok || res.status === 429 || res.status === 404 || res.status === 401) {
          syncedCount++;
        } else {
          remaining.push(ev);
        }
      } catch {
        remaining.push(ev);
      }
    }

    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    setOfflineQueue(remaining);
    if (syncedCount > 0) {
      setFeedback({
        type: "success",
        title: "Synchronisation réseau réussie",
        message: `${syncedCount} passage(s) hors-ligne transmis (doublons ignorés par le serveur).`,
      });
      loadKiosk();
    }
  }, [simulateOffline, loadKiosk]);

  useEffect(() => {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (raw) {
      try {
        setOfflineQueue(JSON.parse(raw));
      } catch {
        setOfflineQueue([]);
      }
    }

    probeScanner();
    loadKiosk();

    const onOnline = () => syncOfflineQueue();
    window.addEventListener("online", onOnline);

    const tick = () =>
      setNowClock(
        new Date().toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [probeScanner, loadKiosk, syncOfflineQueue]);

  useEffect(() => {
    if (!simulateOffline) {
      syncOfflineQueue();
    }
  }, [simulateOffline, syncOfflineQueue]);

  function queueOffline(ev: OfflineEvent) {
    const updated = [...offlineQueue, ev];
    setOfflineQueue(updated);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updated));
    setFeedback({
      type: "warning",
      title: "Mode hors-ligne : passage mis en file",
      message: `Identifiant ${ev.clientEventId.slice(0, 14)}... enregistré localement. Envoi automatique au retour du réseau.`,
    });
  }

  async function handleBiometricScan() {
    if (!device) return;
    setScanning(true);
    setFeedback(null);
    setShowBackupForm(false);

    try {
      const capture = await capturerEmpreinteTMF20(device, selectedMatricule);
      if (!capture.success) {
        setFeedback({
          type: "error",
          title: "Erreur capteur TATVIK TMF20",
          message: capture.errorMessage || "Capture échouée",
        });
        return;
      }

      const payload: OfflineEvent = {
        clientEventId: `TMF20-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        mode: "BIOMETRIE_TMF20",
        templateData: capture.templateData,
        codePoste: "TATVIK-TMF20-01",
        offlineTimestamp: new Date().toISOString(),
      };

      if (simulateOffline || (typeof navigator !== "undefined" && !navigator.onLine)) {
        queueOffline(payload);
        return;
      }

      try {
        const res = await fetch("/api/pointage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          if (data.needBackupCode) setShowBackupForm(true);
          setFeedback({
            type: data.antiBounce ? "warning" : "error",
            title: data.antiBounce ? "Anti-rebond (< 2 min)" : "Identification refusée",
            message: data.error || "Empreinte non reconnue",
          });
        } else {
          setFeedback({
            type: data.enRetard ? "warning" : "success",
            title:
              data.action === "DEPART"
                ? "Départ enregistré"
                : data.enRetard
                  ? "Arrivée avec retard"
                  : "Arrivée confirmée",
            message: data.message,
          });
          await loadKiosk();
        }
      } catch {
        queueOffline(payload);
      }
    } finally {
      setScanning(false);
    }
  }

  async function handleBackupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setScanning(true);
    setFeedback(null);
    const payload: OfflineEvent = {
      clientEventId: `PIN-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      mode: "CODE_SECOURS",
      matricule: backupMatricule,
      codeSecours: backupPin,
      codePoste: "TATVIK-TMF20-01",
      offlineTimestamp: new Date().toISOString(),
    };

    try {
      if (simulateOffline || (typeof navigator !== "undefined" && !navigator.onLine)) {
        queueOffline(payload);
        setShowBackupForm(false);
        setBackupPin("");
        return;
      }

      const res = await fetch("/api/pointage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          title: "Code de secours refusé",
          message: data.error || "Vérifiez le matricule et le code PIN",
        });
      } else {
        setShowBackupForm(false);
        setBackupPin("");
        setFeedback({
          type: data.enRetard ? "warning" : "success",
          title: "Pointage par code de secours validé",
          message: data.message,
        });
        await loadKiosk();
      }
    } catch {
      queueOffline(payload);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-130px)] bg-[#F5F5F7] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* En-tête Borne Apple */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-black/[0.06] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-4">
            <img src="/logo-lamas.png" alt="LAMAS" className="h-11 w-auto object-contain" />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#1D1D1F] sm:text-2xl">
                Borne de Pointage <span className="text-[#0018E6]">TATVIK TMF20</span>
              </h1>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6E6E73]">
                <Usb className="h-3.5 w-3.5 text-[#0018E6]" />
                <span>Poste : TATVIK-TMF20-01 · {device?.info || "Détection en cours..."}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl bg-[#F5F5F7] px-4 py-2 text-right">
              <div className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                <Clock className="h-3 w-3 text-[#0018E6]" />
                <span>Heure Serveur</span>
              </div>
              <div className="font-mono text-lg font-bold text-[#1D1D1F]">
                {nowClock || "--:--:--"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSimulateOffline((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                simulateOffline
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-black/[0.08] bg-white text-[#1D1D1F] hover:border-[#0018E6]"
              }`}
            >
              {simulateOffline ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5 text-emerald-600" />}
              <span>{simulateOffline ? "Mode Hors-Ligne" : "Réseau Actif"}</span>
            </button>

            <button
              type="button"
              onClick={probeScanner}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#0018E6] hover:text-[#0018E6] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Scanner USB</span>
            </button>
          </div>
        </div>

        {offlineQueue.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
            <div className="flex items-center gap-2">
              <CloudOff className="h-4 w-4" />
              <span>{offlineQueue.length} passage(s) en attente de synchronisation réseau.</span>
            </div>
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="rounded-full bg-amber-700 px-3.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              Synchroniser maintenant
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Terminal de scan */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-[30px] border border-black/[0.07] bg-white p-7 shadow-[0_24px_60px_-24px_rgba(10,22,51,0.16)]">
              <BorderBeam />
              <div className="relative z-10 flex flex-col items-center text-center">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                    device?.connected
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-blue-50 text-[#0018E6] ring-1 ring-blue-100"
                  }`}
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  {device?.connected
                    ? `TATVIK TMF20 Connecté (Port ${device.port})`
                    : "Mode Simulateur TMF20 actif (aucun lecteur USB local)"}
                </span>

                {/* Aperçu matériel TATVIK TMF20 + capteur optique animé */}
                <div className="my-6 flex items-center gap-5">
                  <div className="relative flex h-36 w-36 items-center justify-center rounded-full bg-[#F5F5F7] ring-1 ring-black/[0.06]">
                    <motion.div
                      animate={scanning ? { scale: [1, 1.08, 1] } : {}}
                      transition={{ repeat: Infinity, duration: 0.7 }}
                      className="flex h-28 w-28 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/[0.05]"
                    >
                      <Fingerprint
                        className={`h-14 w-14 transition-colors ${
                          scanning ? "text-[#E10600]" : "text-[#0018E6]"
                        }`}
                        strokeWidth={1.4}
                      />
                    </motion.div>
                    {scanning && (
                      <motion.div
                        animate={{ y: [-48, 48, -48] }}
                        transition={{ repeat: Infinity, duration: 0.9 }}
                        className="absolute inset-x-6 h-0.5 rounded-full bg-[#E10600] shadow-[0_0_12px_#E10600]"
                      />
                    )}
                  </div>
                  <div className="hidden sm:block h-36 w-44 overflow-hidden rounded-2xl border border-black/[0.06] bg-[#F5F5F7] shadow-xs">
                    <img
                      src="/images/tatvik-tmf20-hero.jpg"
                      alt="Lecteur TATVIK TMF20"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                {device?.mode === "SIMULATEUR" && (
                  <div className="mb-5 w-full rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4 text-left">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F]">
                      <UserCheck className="h-3.5 w-3.5 text-[#0018E6]" />
                      <span>Empreinte simulée sur le capteur TATVIK TMF20</span>
                    </label>
                    <select
                      value={selectedMatricule}
                      onChange={(e) => setSelectedMatricule(e.target.value)}
                      className="w-full rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-xs font-semibold text-[#1D1D1F]"
                    >
                      {employes.map((emp) => (
                        <option key={emp.id} value={emp.matricule}>
                          {emp.matricule} — {emp.prenom} {emp.nom} ({emp.empreintes.length} empreinte)
                        </option>
                      ))}
                      <option value="INCONNU-999">
                        Empreinte non reconnue (tester le code de secours)
                      </option>
                    </select>
                  </div>
                )}

                <div className="flex w-full flex-col gap-3 sm:flex-row">
                  <ShimmerButton
                    type="button"
                    onClick={handleBiometricScan}
                    disabled={scanning}
                    className="flex-1 py-3.5"
                  >
                    <Fingerprint className="h-4 w-4" />
                    <span>{scanning ? "Capture TMF20..." : "Poser le doigt & Pointer"}</span>
                  </ShimmerButton>

                  <button
                    type="button"
                    onClick={() => setShowBackupForm((v) => !v)}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E10600]/30 bg-red-50/40 px-5 py-3 text-xs font-semibold text-[#E10600] transition hover:bg-[#E10600] hover:text-white cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Code de secours</span>
                  </button>
                </div>

                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-5 flex w-full items-start gap-3 rounded-2xl border p-4 text-left ${
                      feedback.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : feedback.type === "warning"
                          ? "border-amber-200 bg-amber-50 text-amber-900"
                          : "border-red-200 bg-red-50 text-[#E10600]"
                    }`}
                  >
                    {feedback.type === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : feedback.type === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div>
                      <div className="text-xs font-bold">{feedback.title}</div>
                      <div className="mt-0.5 text-xs opacity-90">{feedback.message}</div>
                    </div>
                  </motion.div>
                )}

                {showBackupForm && (
                  <form
                    onSubmit={handleBackupSubmit}
                    className="mt-5 w-full space-y-3 rounded-2xl border border-red-200 bg-red-50/40 p-4 text-left"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#E10600]">
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Saisie du Code de Secours (Démo PIN : 1234)</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        placeholder="Matricule (ex: LAM-003)"
                        value={backupMatricule}
                        onChange={(e) => setBackupMatricule(e.target.value)}
                        className="rounded-xl border border-black/[0.1] bg-white px-3 py-2 text-xs font-semibold"
                      />
                      <input
                        type="password"
                        required
                        placeholder="Code PIN secours"
                        value={backupPin}
                        onChange={(e) => setBackupPin(e.target.value)}
                        className="rounded-xl border border-black/[0.1] bg-white px-3 py-2 text-xs font-semibold"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={scanning}
                      className="w-full rounded-full bg-[#E10600] py-2.5 text-xs font-semibold text-white transition hover:bg-red-700 cursor-pointer"
                    >
                      Valider le pointage de secours
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Journal en direct */}
          <div className="lg:col-span-6">
            <div className="rounded-[30px] border border-black/[0.07] bg-white p-6 shadow-xs">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                  Passages du jour
                </h2>
                <span className="rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#0018E6]">
                  {recent.length} enregistrement(s)
                </span>
              </div>

              <div className="space-y-3">
                {recent.length === 0 ? (
                  <p className="rounded-2xl bg-[#F5F5F7] p-8 text-center text-xs text-[#6E6E73]">
                    Aucun pointage enregistré aujourd&apos;hui.
                  </p>
                ) : (
                  recent.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-2xl border border-black/[0.05] bg-[#FAFAFA] p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white ring-1 ring-black/[0.06]">
                          {p.methode === "CODE_SECOURS" ? (
                            <KeyRound className="h-4 w-4 text-[#E10600]" />
                          ) : (
                            <Fingerprint className="h-4 w-4 text-[#0018E6]" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#1D1D1F]">
                              {p.employe.prenom} {p.employe.nom}
                            </span>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0018E6] ring-1 ring-black/[0.06]">
                              {p.employe.matricule}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6E6E73]">
                            <Building2 className="h-3 w-3" />
                            <span>{p.employe.service?.nom || "Général"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-xs font-semibold text-[#1D1D1F]">
                          {formatHeure(p.heureArrivee)}
                          {p.heureDepart ? ` → ${formatHeure(p.heureDepart)}` : ""}
                        </div>
                        <div className="mt-1 flex justify-end">
                          {p.enRetard ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#E10600]">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Retard (+{p.minutesRetard}m)
                            </span>
                          ) : p.heureDepart ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#0018E6]">
                              <LogOut className="h-2.5 w-2.5" />
                              Terminée
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Présent
                            </span>
                          )}
                        </div>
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
