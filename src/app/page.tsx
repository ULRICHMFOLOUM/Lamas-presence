"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Cpu,
  FileSpreadsheet,
  Fingerprint,
  KeyRound,
  Lock,
  Play,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Timer,
  Usb,
  Users,
} from "lucide-react";
import {
  AnimatedShinyText,
  BentoCard,
  BentoGrid,
  BorderBeam,
  Card3D,
  DotPattern,
  HoverBorderGradient,
  NumberTicker,
  ShimmerButton,
  Spotlight,
} from "@/components/ui/magic-aceternity";
import { detecterTatvikTMF20, type TatvikDeviceStatus } from "@/lib/tatvik-tmf20";
import { LamasLoadingScreen } from "@/components/LamasLoadingScreen";
import { formatHeure } from "@/lib/utils";

interface StatsData {
  totalEmployes: number;
  employesActifs: number;
  empreintesEnrolees: number;
  appareilsAutorises: number;
  presentsAujourdhui: number;
  retardsAujourdhui: number;
  sessionsOuvertes: number;
  congesEnAttente: number;
  derniersPointages: Array<{
    id: number;
    employeNom: string;
    matricule: string;
    service: string;
    heureArrivee: string;
    heureDepart: string | null;
    statut: string;
    enRetard: boolean;
    minutesRetard: number;
  }>;
}

const HERO_MODES = [
  {
    id: "pointage",
    label: "Pointage TMF20",
    icon: Fingerprint,
    image: "/images/tatvik-tmf20-hero.jpg",
    imageAlt: "Lecteur biométrique optique TATVIK TMF20",
    headline: "Identification optique en moins d'une seconde.",
    detail:
      "Le lecteur TATVIK TMF20 capture le gabarit, vérifie l'anti-rebond de 2 minutes et évalue automatiquement les retards selon l'horaire du service.",
    badges: ["RD Service 127.0.0.1", "Anti-rebond 2 min", "Code PIN secours"],
  },
  {
    id: "securite",
    label: "Chiffrement AES-256",
    icon: ShieldCheck,
    image: "/images/security-aes-vault.jpg",
    imageAlt: "Prisme cryptographique AES-256-GCM LAMAS",
    headline: "Gabarits chiffrés. Zéro image brute conservée.",
    detail:
      "Conformément à la modélisation UML LAMAS, chaque empreinte enrôlée est convertie en gabarit puis scellée en AES-256-GCM avant sauvegarde.",
    badges: ["AES-256-GCM", "HMAC-SHA256", "Google Auth & JWT"],
  },
  {
    id: "rh",
    label: "Pilotage RH",
    icon: FileSpreadsheet,
    image: "/images/lamas-kiosk-office.jpg",
    imageAlt: "Borne de pointage biométrique dans le hall LAMAS",
    headline: "Présences, régularisations et exports en un clic.",
    detail:
      "Le Responsable RH supervise les présents, absents et congés, corrige les oublis avec traçabilité et exporte en PDF ou Excel.",
    badges: ["Exports PDF & XLSX", "Absents du jour", "Validation Congés"],
  },
] as const;

export default function HomePage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [device, setDevice] = useState<TatvikDeviceStatus | null>(null);
  const [replayLoader, setReplayLoader] = useState(false);
  const [activeMode, setActiveMode] = useState<(typeof HERO_MODES)[number]["id"]>("pointage");

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) setStats(data);
      })
      .catch(() => undefined);

    detecterTatvikTMF20().then(setDevice);
  }, []);

  const currentMode = HERO_MODES.find((m) => m.id === activeMode) || HERO_MODES[0];

  const feedRows = stats?.derniersPointages?.length
    ? stats.derniersPointages.slice(0, 4).map((p) => ({
        id: p.id,
        employeNom: p.employeNom,
        matricule: p.matricule,
        service: p.service,
        heureText: formatHeure(p.heureArrivee),
        enRetard: p.enRetard,
        minutesRetard: p.minutesRetard,
      }))
    : [
        {
          id: 1,
          employeNom: "Claire Ngo",
          matricule: "LAM-002",
          service: "Ressources Humaines",
          heureText: "07:54:00",
          enRetard: false,
          minutesRetard: 0,
        },
        {
          id: 2,
          employeNom: "Samuel Kamga",
          matricule: "LAM-003",
          service: "Production & Qualité",
          heureText: "08:28:00",
          enRetard: true,
          minutesRetard: 28,
        },
        {
          id: 3,
          employeNom: "Ulrich Mfoloum",
          matricule: "LAM-001",
          service: "Informatique & Biométrie",
          heureText: "07:58:12",
          enRetard: false,
          minutesRetard: 0,
        },
      ];

  return (
    <div className="relative overflow-hidden bg-white text-[#1D1D1F]">
      {replayLoader && (
        <LamasLoadingScreen forceShow onComplete={() => setReplayLoader(false)} />
      )}

      {/* ==================== APPLE-STYLE FLAGSHIP HERO ==================== */}
      <section className="relative pt-14 pb-24 sm:pt-20 sm:pb-32">
        <Spotlight />
        <DotPattern />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          {/* Eyebrow centré style Apple */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex justify-center"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full border border-black/[0.08] bg-white/85 px-4 py-1.5 text-xs font-semibold shadow-xs backdrop-blur-md">
              <span className="flex h-2 w-2 rounded-full bg-[#E10600]" />
              <AnimatedShinyText>
                LAMAS · SATISFACTION GUARANTEED · TATVIK TMF20
              </AnimatedShinyText>
            </div>
          </motion.div>

          {/* Titre monumental Apple */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.06 }}
            className="mx-auto mt-7 max-w-4xl text-center"
          >
            <h1 className="text-4xl font-bold tracking-[-0.04em] text-[#1D1D1F] sm:text-6xl lg:text-[68px] lg:leading-[1.03]">
              La présence biométrique.{" "}
              <span className="bg-gradient-to-r from-[#0018E6] via-[#002BFF] to-[#E10600] bg-clip-text text-transparent">
                Pure précision LAMAS.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#6E6E73] sm:text-xl">
              Conçue autour du lecteur optique{" "}
              <span className="font-semibold text-[#1D1D1F]">TATVIK TMF20</span> et d&apos;une
              architecture UML complète. Enrôlement chiffré, pointage instantané et pilotage RH
              d&apos;une fluidité remarquable.
            </p>
          </motion.div>

          {/* Double CTA centré */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link href="/pointer">
              <ShimmerButton background="linear-gradient(135deg, #0018E6 0%, #002BFF 100%)">
                <Fingerprint className="h-4 w-4" strokeWidth={2} />
                <span>Lancer la Borne TMF20</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </ShimmerButton>
            </Link>

            <Link href="/login">
              <HoverBorderGradient>
                <Lock className="h-4 w-4 text-[#0018E6]" strokeWidth={2} />
                <span>Connexion &amp; Google Auth</span>
              </HoverBorderGradient>
            </Link>

            <button
              type="button"
              onClick={() => setReplayLoader(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-[#6E6E73] transition hover:bg-[#F5F5F7] hover:text-[#1D1D1F] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[#E10600]" strokeWidth={2} />
              <span>Revoir l&apos;animation d&apos;accueil</span>
            </button>
          </motion.div>

          {/* Sélecteur segmenté Apple + Vitrine Matériel / Logiciel */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.22 }}
            className="mt-14"
          >
            {/* Segmented Control */}
            <div className="mb-6 flex justify-center">
              <div className="inline-flex flex-wrap justify-center gap-1 rounded-full border border-black/[0.06] bg-[#F5F5F7] p-1.5">
                {HERO_MODES.map((m) => {
                  const Icon = m.icon;
                  const active = activeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMode(m.id)}
                      className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? "bg-white text-[#1D1D1F] shadow-sm ring-1 ring-black/[0.05]"
                          : "text-[#6E6E73] hover:text-[#1D1D1F]"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${active ? "text-[#0018E6]" : "text-[#86868B]"}`}
                        strokeWidth={2}
                      />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scène produit Apple Card3D + BorderBeam */}
            <Card3D>
              <div className="relative overflow-hidden rounded-[32px] border border-black/[0.08] bg-white p-6 shadow-[0_32px_70px_-24px_rgba(10,22,51,0.16)] sm:p-10">
                <BorderBeam />
                <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                  {/* Colonne Gauche : Visuel Capteur TATVIK TMF20 + Mode actif */}
                  <div className="lg:col-span-6 space-y-6">
                    <div className="flex items-center justify-between">
                      <img
                        src="/logo-lamas.png"
                        alt="Logo LAMAS"
                        className="h-11 w-auto object-contain"
                      />
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                          device?.connected
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-blue-50 text-[#0018E6] ring-1 ring-blue-100"
                        }`}
                      >
                        <Usb className="h-3.5 w-3.5" strokeWidth={2} />
                        {device?.connected
                          ? `TMF20 Connecté (Port ${device.port})`
                          : "TMF20 RD + Simulateur"}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-3xl bg-[#F5F5F7] ring-1 ring-black/[0.04]">
                      <div className="relative h-48 w-full overflow-hidden bg-white sm:h-56">
                        <motion.img
                          key={currentMode.image}
                          initial={{ opacity: 0.4, scale: 1.03 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.45 }}
                          src={currentMode.image}
                          alt={currentMode.imageAlt}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-6">
                        <div className="flex items-start gap-4">
                          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.06]">
                            <Fingerprint className="h-6 w-6 text-[#0018E6]" strokeWidth={1.6} />
                            <motion.div
                              animate={{ opacity: [0.3, 1, 0.3], scale: [0.96, 1.05, 0.96] }}
                              transition={{ repeat: Infinity, duration: 2.2 }}
                              className="absolute inset-0 rounded-2xl ring-2 ring-[#E10600]/45"
                            />
                          </div>
                          <div>
                            <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                              {currentMode.headline}
                            </h2>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
                              {currentMode.detail}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          {currentMode.badges.map((badge) => (
                            <span
                              key={badge}
                              className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06]"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 4 métriques épurées Apple */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73]">
                          <Users className="h-3.5 w-3.5 text-[#0018E6]" />
                          <span>Employés</span>
                        </div>
                        <div className="mt-1 text-2xl font-bold text-[#1D1D1F]">
                          <NumberTicker value={stats?.totalEmployes ?? 4} />
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Présents</span>
                        </div>
                        <div className="mt-1 text-2xl font-bold text-[#0018E6]">
                          <NumberTicker value={stats?.presentsAujourdhui ?? 2} />
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73]">
                          <Timer className="h-3.5 w-3.5 text-[#E10600]" />
                          <span>Retards</span>
                        </div>
                        <div className="mt-1 text-2xl font-bold text-[#E10600]">
                          <NumberTicker value={stats?.retardsAujourdhui ?? 1} />
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73]">
                          <ScanLine className="h-3.5 w-3.5 text-[#0018E6]" />
                          <span>Gabarits</span>
                        </div>
                        <div className="mt-1 text-2xl font-bold text-[#1D1D1F]">
                          <NumberTicker value={stats?.empreintesEnrolees ?? 4} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Colonne Droite : Télémétrie temps réel épurée */}
                  <div className="lg:col-span-6">
                    <div className="rounded-3xl border border-black/[0.06] bg-[#FAFAFA] p-5 sm:p-6">
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="text-xs font-bold tracking-tight text-[#1D1D1F]">
                            Activité biométrique en direct
                          </span>
                        </div>
                        <Link
                          href="/pointer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0018E6] hover:underline"
                        >
                          <span>Ouvrir la borne</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>

                      <div className="space-y-2.5">
                        {feedRows.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-2xl border border-black/[0.05] bg-white px-4 py-3 shadow-2xs"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                  p.enRetard
                                    ? "bg-red-50 text-[#E10600]"
                                    : "bg-blue-50 text-[#0018E6]"
                                }`}
                              >
                                <Fingerprint className="h-4 w-4" strokeWidth={2} />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-[#1D1D1F]">
                                  {p.employeNom}
                                </div>
                                <div className="text-[11px] text-[#6E6E73]">
                                  {p.matricule} · {p.service}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="font-mono text-xs font-semibold text-[#1D1D1F]">
                                {p.heureText}
                              </div>
                              <div className="mt-0.5">
                                <span
                                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    p.enRetard
                                      ? "bg-red-50 text-[#E10600]"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {p.enRetard ? `Retard +${p.minutesRetard}m` : "À l'heure"}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card3D>
          </motion.div>
        </div>
      </section>

      {/* ==================== APPLE BENTO FEATURE SHOWCASE ==================== */}
      <section className="border-t border-black/[0.05] bg-[#F5F5F7] py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-14 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0018E6]">
              Architecture &amp; Innovation
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
              Pensé pour chaque rôle.{" "}
              <span className="text-[#6E6E73]">Fidèle au modèle UML.</span>
            </h2>
          </div>

          <BentoGrid>
            <BentoCard
              className="md:col-span-7"
              variant="light"
              accent="blue"
              eyebrow="Matériel FAP20"
              icon={<Fingerprint className="h-6 w-6" strokeWidth={1.75} />}
              title="Lecteur Biométrique TATVIK TMF20"
              description="Communication native avec l'agent local RD Service (127.0.0.1) et mode simulateur transparent pour les démonstrations."
              media={
                <img
                  src="/images/tatvik-tmf20-hero.jpg"
                  alt="Scanner biométrique TATVIK TMF20"
                  className="h-48 w-full object-cover"
                />
              }
              items={[
                "Détection automatique sur les ports 11100 à 11120",
                "Règle anti-rebond stricte (< 2 minutes)",
                "Bascule instantanée vers le code PIN de secours",
              ]}
            />

            <BentoCard
              className="md:col-span-5"
              variant="dark"
              accent="red"
              eyebrow="Sécurité"
              icon={<ShieldCheck className="h-6 w-6" strokeWidth={1.75} />}
              title="Chiffrement AES-256-GCM"
              description="Aucune image d'empreinte n'est jamais enregistrée. Seuls des gabarits chiffrés et scellés par HMAC-SHA256 transitent."
              media={
                <img
                  src="/images/security-aes-vault.jpg"
                  alt="Prisme de sécurité biométrique AES-256"
                  className="h-48 w-full object-cover"
                />
              }
              items={[
                "Google Auth OAuth 2.0 & Identifiants hachés",
                "Validation stricte des postes de pointage autorisés",
              ]}
            />

            <BentoCard
              className="md:col-span-4"
              variant="light"
              accent="blue"
              eyebrow="Acteur Employé"
              icon={<Clock className="h-6 w-6" strokeWidth={1.75} />}
              title="Pointages & Historique"
              description="Suivi personnel des arrivées, sorties multiples de journée, calcul automatique des durées et demandes de congés."
            />

            <BentoCard
              className="md:col-span-4"
              variant="light"
              accent="red"
              eyebrow="Acteur Responsable RH"
              icon={<CalendarCheck className="h-6 w-6" strokeWidth={1.75} />}
              title="Régularisation & Exports"
              description="Audit complet des présences, régularisations justifiées en table Correction, validation des congés et exports PDF / Excel."
            />

            <BentoCard
              className="md:col-span-4"
              variant="light"
              accent="blue"
              eyebrow="Acteur Administrateur"
              icon={<Cpu className="h-6 w-6" strokeWidth={1.75} />}
              title="Enrôlement & Gouvernance"
              description="Enrôlement des doigts sur TMF20, configuration des horaires, tolérances de retard, services et bornes autorisées."
            />
          </BentoGrid>
        </div>
      </section>

      {/* ==================== SECTION CALLOUT FINAL ==================== */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[32px] border border-black/[0.06] bg-[#F5F5F7] p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <img
                src="/logo-lamas.png"
                alt="LAMAS"
                className="h-14 w-auto object-contain"
              />
              <h2 className="mt-5 text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
                Installable en PWA sur borne, tablette ou PC.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6E6E73] sm:text-base">
                Démarrez immédiatement un pointage biométrique dans votre hall d&apos;accueil ou
                accédez à votre tableau de bord métier LAMAS.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link href="/pointer">
                  <ShimmerButton background="linear-gradient(135deg, #E10600 0%, #B80000 100%)">
                    <Sparkles className="h-4 w-4" />
                    <span>Ouvrir la Borne Maintenant</span>
                  </ShimmerButton>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-black/[0.1] bg-white px-6 py-3 text-sm font-semibold text-[#1D1D1F] transition hover:bg-slate-50"
                >
                  <KeyRound className="h-4 w-4 text-[#0018E6]" />
                  <span>Accéder à mon espace</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-[24px] shadow-xl ring-1 ring-black/[0.06]">
                <img
                  src="/images/lamas-kiosk-office.jpg"
                  alt="Hall d'accueil d'entreprise avec borne biométrique LAMAS"
                  className="h-64 w-full object-cover sm:h-80"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
