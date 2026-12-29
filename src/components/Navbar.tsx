"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  ClipboardList,
  Fingerprint,
  Home,
  History,
  LogIn,
  LogOut,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;

  const links = [
    { href: "/", label: "Accueil", icon: Home },
    { href: "/pointer", label: "Borne TMF20", icon: Fingerprint },
    ...(role === "EMPLOYE" || role === "RESPONSABLE_RH" || role === "ADMINISTRATEUR"
      ? [{ href: "/employe", label: "Historique", icon: History }]
      : []),
    ...(role === "RESPONSABLE_RH" || role === "ADMINISTRATEUR"
      ? [{ href: "/rh", label: "Espace RH", icon: ClipboardList }]
      : []),
    ...(role === "ADMINISTRATEUR"
      ? [{ href: "/admin", label: "Administration", icon: Settings }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/80 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-9 w-14 items-center justify-center rounded-xl bg-white p-1 ring-1 ring-black/[0.06] shadow-xs transition-transform duration-300 group-hover:scale-105">
            <img
              src="/logo-lamas.png"
              alt="LAMAS Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="leading-none">
            <span className="block text-[15px] font-bold tracking-tight text-[#1D1D1F]">
              LAMAS <span className="text-[#E10600]">Présences</span>
            </span>
            <span className="mt-0.5 block text-[10px] font-medium tracking-wide text-[#6E6E73]">
              TATVIK TMF20 · Satisfaction Guaranteed
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1 rounded-full border border-black/[0.06] bg-[#F5F5F7]/80 p-1">
          {links.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200",
                  active
                    ? "bg-[#1D1D1F] text-white shadow-xs"
                    : "text-[#424245] hover:bg-white hover:text-[#1D1D1F]"
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {session?.user ? (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex flex-col items-end text-right leading-tight">
                <span className="text-xs font-semibold text-[#1D1D1F]">
                  {session.user.name}
                </span>
                <span className="text-[10px] font-semibold tracking-wide text-[#0018E6]">
                  {session.user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/70 px-3.5 py-1.5 text-xs font-semibold text-[#E10600] transition hover:bg-[#E10600] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-full bg-[#0018E6] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <LogIn className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Connexion</span>
            </Link>
          )}
        </div>
      </div>

      {/* Navigation mobile */}
      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-black/[0.04] px-3 py-2">
        {links.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
                active ? "bg-[#1D1D1F] text-white" : "bg-[#F5F5F7] text-[#424245]"
              )}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </header>
  );
}
