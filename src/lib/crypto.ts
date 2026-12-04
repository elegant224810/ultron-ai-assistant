import crypto from "node:crypto";
import { getEnvConfig } from "./env";

let ephemeralDevSecret: string | null = null;

function getSecretMaterial(): string {
  const env = getEnvConfig();
  if (env.sessionSecret) {
    return env.sessionSecret;
  }
  if (env.googleClientSecret) {
    return `ultron-oauth:${env.googleClientSecret}`;
  }
  if (env.geminiKey) {
    return `ultron-gemini:${env.geminiKey}`;
  }
  if (!ephemeralDevSecret) {
    // Stable fallback for local dev when no secrets exist yet
    ephemeralDevSecret =
      process.env.NODE_ENV === "production"
        ? crypto.randomBytes(32).toString("hex")
        : "ultron-local-dev-session-secret-change-in-prod";
  }
  return ephemeralDevSecret;
}

function deriveAesKey(): Buffer {
  return crypto.createHash("sha256").update(getSecretMaterial()).digest();
}

export function encryptJson<T>(payload: T): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptJson<T>(token: string): T | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [ivStr, tagStr, dataStr] = parts;
    const iv = Buffer.from(ivStr, "base64url");
    const authTag = Buffer.from(tagStr, "base64url");
    const encrypted = Buffer.from(dataStr, "base64url");
    if (iv.length !== 12 || authTag.length !== 16) return null;

    const key = deriveAesKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
