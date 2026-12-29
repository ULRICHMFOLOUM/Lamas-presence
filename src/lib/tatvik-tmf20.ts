"use client";

export interface TatvikDeviceStatus {
  connected: boolean;
  mode: "RD_SERVICE" | "WEBSOCKET" | "SIMULATEUR";
  port?: number;
  protocol?: "http" | "https";
  info: string;
  deviceModel: string;
  serialHint?: string;
}

export interface TatvikCaptureResult {
  success: boolean;
  mode: "RD_SERVICE" | "WEBSOCKET" | "SIMULATEUR";
  templateData: string;
  qualityScore: number;
  errorMessage?: string;
}

const DEFAULT_PID_OPTIONS = `<?xml version="1.0"?>
<PidOptions ver="1.0">
  <Opts fCount="1" fType="2" iCount="0" pCount="0" format="0" pidVer="2.0" timeout="10000" posh="UNKNOWN" env="P" />
</PidOptions>`;

async function tryFetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 700
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Détecte l'Agent local / Tatvik TMF20 RD Service sur 127.0.0.1 (ports 11100..11120).
 * Utilise d'abord /api/tatvik/probe (test TCP silencieux) pour éviter les erreurs
 * net::ERR_CONNECTION_REFUSED dans la console du navigateur lorsqu'aucun lecteur USB n'est branché.
 */
export async function detecterTatvikTMF20(): Promise<TatvikDeviceStatus> {
  if (typeof window === "undefined") {
    return {
      connected: false,
      mode: "SIMULATEUR",
      info: "Environnement serveur",
      deviceModel: "TATVIK TMF20",
    };
  }

  let candidatePorts: number[] = [];
  try {
    const probeRes = await tryFetchWithTimeout("/api/tatvik/probe", {}, 1500);
    if (probeRes.ok) {
      const data = await probeRes.json();
      candidatePorts = Array.isArray(data.openPorts) ? data.openPorts : [];
    }
  } catch {
    candidatePorts = [];
  }

  if (candidatePorts.length === 0) {
    return {
      connected: false,
      mode: "SIMULATEUR",
      info: "Aucun RD Service actif sur 127.0.0.1:11100-11120 — Mode Simulateur TMF20 actif",
      deviceModel: "TATVIK TMF20 (Mode Démonstration)",
    };
  }

  for (const port of candidatePorts) {
    for (const protocol of ["http", "https"] as const) {
      const baseUrl = `${protocol}://127.0.0.1:${port}`;
      try {
        const res = await tryFetchWithTimeout(baseUrl, { method: "RDSERVICE" }, 450);
        const xmlText = await res.text();
        if (xmlText.includes("RDService") || xmlText.toUpperCase().includes("TATVIK") || xmlText.toUpperCase().includes("TMF20")) {
          const isReady = xmlText.includes('status="READY"') || xmlText.includes("READY");
          return {
            connected: isReady,
            mode: "RD_SERVICE",
            port,
            protocol,
            info: isReady
              ? `TATVIK TMF20 prêt sur 127.0.0.1:${port}`
              : `RD Service détecté (port ${port}), capteur non prêt`,
            deviceModel: "TATVIK TMF20 (FAP20 RD)",
          };
        }
      } catch {
        // Port non compatible RD Service
      }
    }
  }

  return {
    connected: false,
    mode: "SIMULATEUR",
    info: "Aucun RD Service détecté sur 127.0.0.1:11100-11120 — Mode Simulateur TMF20 actif",
    deviceModel: "TATVIK TMF20 (Mode Démonstration)",
  };
}

/**
 * Lance la capture d'empreinte sur le Tatvik TMF20 réel via CAPTURE /rd/capture,
 * ou génère une capture de gabarit déterministe en mode simulateur pour la soutenance.
 */
export async function capturerEmpreinteTMF20(
  status: TatvikDeviceStatus,
  simulatedMatricule?: string
): Promise<TatvikCaptureResult> {
  if (status.mode === "RD_SERVICE" && status.port && status.protocol) {
    const captureUrl = `${status.protocol}://127.0.0.1:${status.port}/rd/capture`;
    try {
      const res = await tryFetchWithTimeout(
        captureUrl,
        {
          method: "CAPTURE",
          headers: { "Content-Type": "text/xml; charset=utf-8" },
          body: DEFAULT_PID_OPTIONS,
        },
        12000
      );
      const xmlText = await res.text();
      if (xmlText.includes('errCode="0"') || xmlText.includes("<Data")) {
        const dataMatch = xmlText.match(/<Data[^>]*>([\s\S]*?)<\/Data>/i);
        const templateData = dataMatch?.[1]?.trim() || xmlText;
        return {
          success: true,
          mode: "RD_SERVICE",
          templateData,
          qualityScore: 94,
        };
      }
      const errInfoMatch = xmlText.match(/errInfo="([^"]*)"/i);
      return {
        success: false,
        mode: "RD_SERVICE",
        templateData: "",
        qualityScore: 0,
        errorMessage: errInfoMatch?.[1] || "Échec de capture sur le lecteur TATVIK TMF20",
      };
    } catch (err) {
      return {
        success: false,
        mode: "RD_SERVICE",
        templateData: "",
        qualityScore: 0,
        errorMessage:
          err instanceof Error
            ? `Erreur liaison TATVIK TMF20 : ${err.message}`
            : "Impossible de joindre l'agent local TMF20",
      };
    }
  }

  // Mode Simulateur TMF20 (soutenance / démonstration sans matériel USB)
  await new Promise((resolve) => setTimeout(resolve, 900));
  const key = (simulatedMatricule || "EMP-UNKNOWN").trim().toUpperCase();
  return {
    success: true,
    mode: "SIMULATEUR",
    templateData: `TMF20-FMR-V2::${key}`,
    qualityScore: 96,
  };
}

