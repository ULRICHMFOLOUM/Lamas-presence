import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LAMAS Présences — Gestion Biométrique",
    short_name: "LAMAS",
    description:
      "Système de gestion des présences biométrique LAMAS avec lecteur TATVIK TMF20 — Satisfaction Guaranteed.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0018E6",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

