"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BorderBeam, ShimmerButton } from "@/components/ui/magic-aceternity";

const DEMO_ACCOUNTS = [
  { label: "Administrateur", email: "admin@lamas.com", pass: "Lamas@2026" },
  { label: "Responsable RH", email: "rh@lamas.com", pass: "Lamas@2026" },
  { label: "Employé", email: "employe@lamas.com", pass: "Lamas@2026" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        setError("Email ou mot de passe incorrect.");
      } else {
        const sessionRes = await fetch("/api/auth/session");
        const sessionData = await sessionRes.json();
        const role = sessionData?.user?.role;
        if (role === "ADMINISTRATEUR") router.push("/admin");
        else if (role === "RESPONSABLE_RH") router.push("/rh");
        else router.push("/employe");
        router.refresh();
      }
    } catch {
      setError("Impossible de contacter le serveur d'authentification.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-130px)] items-center justify-center bg-[#F5F5F7] px-4 py-14">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md overflow-hidden rounded-[30px] border border-black/[0.07] bg-white p-8 shadow-[0_24px_60px_-20px_rgba(10,22,51,0.18)]"
      >
        <BorderBeam />
        <div className="relative z-10">
          <div className="flex flex-col items-center text-center">
            <img src="/logo-lamas.png" alt="Logo LAMAS" className="h-14 w-auto object-contain" />
            <h1 className="mt-5 text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
              Connexion à <span className="text-[#0018E6]">LAMAS</span>
            </h1>
            <p className="mt-1.5 text-xs text-[#6E6E73]">
              Authentification sécurisée par Google Auth ou identifiants entreprise
            </p>
          </div>

          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: "/employe" })}
            className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-full border border-black/[0.1] bg-white px-4 py-3 text-sm font-semibold text-[#1D1D1F] shadow-xs transition hover:border-[#0018E6] hover:bg-[#F5F5F7] cursor-pointer"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continuer avec Google Auth</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-[11px] font-semibold tracking-wider text-[#86868B]">
            <div className="h-px flex-1 bg-black/[0.08]" />
            <span>OU IDENTIFIANTS</span>
            <div className="h-px flex-1 bg-black/[0.08]" />
          </div>

          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F]">
                <Mail className="h-3.5 w-3.5 text-[#0018E6]" />
                <span>Adresse Email</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@lamas.com"
                className="w-full rounded-2xl border border-black/[0.1] bg-[#FAFAFA] px-4 py-2.5 text-sm text-[#1D1D1F] outline-none transition focus:border-[#0018E6] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F]">
                <KeyRound className="h-3.5 w-3.5 text-[#0018E6]" />
                <span>Mot de passe</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-black/[0.1] bg-[#FAFAFA] px-4 py-2.5 text-sm text-[#1D1D1F] outline-none transition focus:border-[#0018E6] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#E10600]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <ShimmerButton type="submit" disabled={loading} className="w-full py-3">
              <Lock className="h-4 w-4" />
              <span>{loading ? "Authentification..." : "Se connecter"}</span>
              <ArrowRight className="h-4 w-4" />
            </ShimmerButton>
          </form>

          <div className="mt-6 rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6E6E73]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0018E6]" />
              <span>Accès rapides soutenance (mdp : Lamas@2026)</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-black/[0.06] bg-white px-2 py-2 text-[11px] font-semibold text-[#1D1D1F] transition hover:border-[#0018E6] hover:text-[#0018E6] cursor-pointer"
                >
                  <UserCheck className="h-3 w-3 shrink-0 text-[#0018E6]" />
                  <span className="truncate">{acc.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
