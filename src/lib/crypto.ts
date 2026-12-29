import crypto from "crypto";

const RAW_KEY =
  process.env.BIOMETRIC_ENCRYPTION_KEY ||
  process.env.AUTH_SECRET ||
  "lamas-biometric-tmf20-secret-key-2026";

function getAesKey(): Buffer {
  return crypto.createHash("sha256").update(RAW_KEY).digest();
}

/**
 * Chiffre un gabarit biométrique (ISO/FMR/PID) en AES-256-GCM.
 * Conformément au diagramme de classes UML : aucune image brute n'est stockée.
 */
export function chiffrerGabarit(gabaritClair: string): string {
  const iv = crypto.randomBytes(12);
  const key = getAesKey();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(gabaritClair, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function dechiffrerGabarit(gabaritChiffre: string): string {
  const [ivB64, tagB64, encB64] = gabaritChiffre.split(":");
  if (!ivB64 || !tagB64 || !encB64) {
    throw new Error("Format de gabarit chiffré invalide");
  }
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(encB64, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getAesKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

/**
 * Empreinte HMAC déterministe utilisée pour la comparaison rapide sans exposer le gabarit.
 */
export function calculerHashGabarit(gabaritNormalise: string): string {
  return crypto
    .createHmac("sha256", getAesKey())
    .update(gabaritNormalise.trim())
    .digest("hex");
}

