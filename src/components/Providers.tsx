"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { LamasLoadingScreen } from "@/components/LamasLoadingScreen";
import { Navbar } from "@/components/Navbar";
import { PwaRegister } from "@/components/PwaRegister";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <LamasLoadingScreen />
      <Navbar />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-black/[0.06] bg-[#F5F5F7] py-8 text-xs text-[#6E6E73]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/logo-lamas.png" alt="LAMAS" className="h-6 w-auto object-contain" />
            <span className="font-semibold text-[#1D1D1F]">
              LAMAS — Satisfaction Guaranteed
            </span>
          </div>
          <div className="flex items-center gap-4 font-medium">
            <span>Système Biométrique TATVIK TMF20</span>
            <span className="text-black/20">|</span>
            <span>Architecture UML 2026</span>
          </div>
        </div>
      </footer>
      <PwaRegister />
    </SessionProvider>
  );
}
