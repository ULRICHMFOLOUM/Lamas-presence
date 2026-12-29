"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Fingerprint,
  Laptop,
  ShieldCheck,
  Smartphone,
  Usb,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const BOOT_STEPS = [
  { text: "Initialisation du pont matériel TATVIK TMF20...", icon: Usb },
  { text: "Vérification du chiffrement biométrique AES-256...", icon: ShieldCheck },
  { text: "Synchronisation des gabarits & horaires LAMAS...", icon: Fingerprint },
  { text: "Système prêt — Satisfaction Guaranteed", icon: CheckCircle2 },
];

export function LamasLoadingScreen({
  forceShow = false,
  onComplete,
}: {
  forceShow?: boolean;
  onComplete?: () => void;
}) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // Déclenche le loading page au chargement initial ET à chaque changement de page
  useEffect(() => {
    setVisible(true);
    setProgress(0);
    setStepIdx(0);
    setShowInstallGuide(false);

    const start = Date.now();
    const duration = forceShow ? 2000 : 1400;

    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);

      if (pct < 28) setStepIdx(0);
      else if (pct < 60) setStepIdx(1);
      else if (pct < 90) setStepIdx(2);
      else setStepIdx(3);

      if (pct >= 100) {
        clearInterval(timer);
      }
    }, 25);

    return () => clearInterval(timer);
  }, [pathname, forceShow]);

  // Fermeture automatique douce à 100% sauf si l'utilisateur consulte le guide d'installation
  useEffect(() => {
    if (!visible || progress < 100 || showInstallGuide) return;
    const timeout = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 650);
    return () => clearTimeout(timeout);
  }, [visible, progress, showInstallGuide, onComplete]);

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallGuide((prev) => !prev);
    }
  }

  function handleEnterSite() {
    setVisible(false);
    onComplete?.();
  }

  const ActiveIcon = BOOT_STEPS[stepIdx].icon;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`lamas-loader-${pathname}`}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6"
        >
          {/* Halo tricolore diffus style Apple Keynote */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-1/3 top-1/3 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0018E6]/10 blur-[120px]" />
            <div className="absolute right-1/3 bottom-1/3 h-96 w-96 translate-x-1/2 translate-y-1/2 rounded-full bg-[#E10600]/10 blur-[120px]" />
          </div>

          <div className="relative flex w-full max-w-md flex-col items-center text-center">
            {/* Anneau de scan biométrique autour du logo LAMAS */}
            <div className="relative flex h-44 w-44 items-center justify-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2.6, ease: "linear" }}
                className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#0018E6] border-r-[#E10600]"
              />
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ repeat: Infinity, duration: 4.5, ease: "linear" }}
                className="absolute inset-3 rounded-full border border-dashed border-black/15"
              />
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full bg-white p-3.5 shadow-[0_16px_40px_-10px_rgba(10,22,51,0.16)] ring-1 ring-black/[0.06]"
              >
                <img
                  src="/logo-lamas.png"
                  alt="Logo LAMAS"
                  className="h-auto w-full object-contain"
                />
                <motion.div
                  animate={{ y: [-46, 46, -46] }}
                  transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
                  className="pointer-events-none absolute inset-x-2 h-[1.5px] bg-gradient-to-r from-[#0018E6] via-[#E10600] to-[#0018E6] shadow-[0_0_10px_#E10600]"
                />
              </motion.div>
            </div>

            {/* Titre & étape en cours */}
            <div className="mt-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#0018E6] ring-1 ring-black/[0.05]">
                LAMAS · TATVIK TMF20
              </span>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
                LAMAS <span className="text-[#E10600]">Présences</span>
              </h2>
              <div className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-[#6E6E73]">
                <ActiveIcon className="h-3.5 w-3.5 text-[#0018E6]" strokeWidth={2} />
                <span>{BOOT_STEPS[stepIdx].text}</span>
              </div>
            </div>

            {/* Barre de progression */}
            <div className="mt-6 w-full max-w-[290px]">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F5F7]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0018E6] via-[#E10600] to-[#0018E6] transition-all duration-75"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-[#86868B]">
                <span>Biométrie &amp; PWA</span>
                <span className="tabular-nums font-bold text-[#1D1D1F]">{progress}%</span>
              </div>
            </div>

            {/* Bouton Installer sur Téléphone & Ordinateur + Bouton Entrer */}
            <div className="mt-7 flex w-full flex-col items-center gap-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {!installed ? (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0018E6] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_-8px_rgba(0,24,230,0.5)] transition hover:scale-[1.02] hover:bg-blue-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={2.2} />
                    <span>Installer sur Téléphone &amp; PC</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Application installée !
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleEnterSite}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#F5F5F7] cursor-pointer"
                >
                  <span>Accéder au site</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#E10600]" />
                </button>
              </div>

              {showInstallGuide && (
                <div className="mt-2 w-full rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-4 text-left text-[11px] text-[#424245]">
                  <div className="flex items-start gap-2">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#0018E6]" />
                    <p>
                      <strong className="text-[#1D1D1F]">Téléphone (iPhone / Android) :</strong>{" "}
                      Ouvrez le menu du navigateur (<strong>Partager</strong> sur Safari ou{" "}
                      <strong>⋮</strong> sur Chrome) puis choisissez{" "}
                      <strong>« Sur l&apos;écran d&apos;accueil / Installer l&apos;app »</strong>.
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-start gap-2">
                    <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" />
                    <p>
                      <strong className="text-[#1D1D1F]">Ordinateur (Chrome / Edge) :</strong>{" "}
                      Cliquez sur l&apos;icône <strong>Installer</strong> dans la barre
                      d&apos;adresse en haut à droite.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
