import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "LAMAS Présences — Système Biométrique TATVIK TMF20",
  description:
    "Plateforme PWA de gestion des présences, enrôlement biométrique TATVIK TMF20, régularisation RH et rapports LAMAS.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LAMAS Présences",
  },
};

export const viewport: Viewport = {
  themeColor: "#0018E6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-[#0A1633] font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
