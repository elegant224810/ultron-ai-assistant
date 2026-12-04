export interface EnvConfig {
  geminiKey: string;
  geminiModel: string;
  elevenLabsKey: string;
  voiceId: string;
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;
  sessionSecret: string;
  publicAppUrl: string;
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export function getEnvConfig(): EnvConfig {
  return {
    geminiKey: clean(process.env.GEMINI_KEY) || clean(process.env.GEMINI_API_KEY),
    geminiModel: clean(process.env.GEMINI_MODEL) || "gemini-2.5-flash",
    elevenLabsKey: clean(process.env.ELEVENLABS_KEY),
    voiceId: clean(process.env.VOICE_ID),
    googleClientId: clean(process.env.GOOGLE_CLIENT_ID),
    googleClientSecret: clean(process.env.GOOGLE_CLIENT_SECRET),
    googleRedirectUri: clean(process.env.GOOGLE_REDIRECT_URI),
    sessionSecret: clean(process.env.ULTRON_SESSION_SECRET),
    publicAppUrl: clean(process.env.NEXT_PUBLIC_APP_URL),
  };
}

/**
 * Resolves the canonical origin for OAuth callbacks across local dev and Vercel deployments.
 */
export function resolveBaseUrl(req?: Request): string {
  const env = getEnvConfig();
  if (env.publicAppUrl) {
    return env.publicAppUrl.replace(/\/+$/, "");
  }

  if (req) {
    const forwardedHost = req.headers.get("x-forwarded-host");
    const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`;
    }

    try {
      const url = new URL(req.url);
      if (url.origin && url.origin !== "null") {
        return url.origin;
      }
    } catch {
      // Fallback below
    }
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, "")}`;
  }

  return "http://localhost:3000";
}

export function resolveGoogleRedirectUri(req?: Request): string {
  const env = getEnvConfig();
  if (env.googleRedirectUri) {
    return env.googleRedirectUri;
  }
  return `${resolveBaseUrl(req)}/api/auth/google/callback`;
}
