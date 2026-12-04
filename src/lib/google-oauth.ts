import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { decryptJson, encryptJson } from "./crypto";
import { getEnvConfig } from "./env";
import type { GoogleTokens } from "./types";

export const GOOGLE_SESSION_COOKIE = "ultron_google_session";
export const GOOGLE_OAUTH_STATE_COOKIE = "ultron_google_oauth_state";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

export function buildGoogleAuthUrl(state: string, redirectUri: string): string {
  const env = getEnvConfig();
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<GoogleTokens> {
  const env = getEnvConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Failed to exchange Google OAuth code."
    );
  }

  const profile = await fetchGoogleUserInfo(data.access_token).catch(() => null);

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope,
    email: profile?.email,
    name: profile?.name,
  };
}

export async function refreshGoogleAccessToken(
  tokens: GoogleTokens
): Promise<GoogleTokens | null> {
  if (!tokens.refresh_token) return null;
  const env = getEnvConfig();
  if (!env.googleClientId || !env.googleClientSecret) return null;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      refresh_token: tokens.refresh_token,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!data.access_token) return null;

  return {
    ...tokens,
    access_token: data.access_token,
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope ?? tokens.scope,
  };
}

export async function fetchGoogleUserInfo(
  accessToken: string
): Promise<{ email?: string; name?: string } | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { email?: string; name?: string };
  return { email: data.email, name: data.name };
}

export async function getValidGoogleTokens(): Promise<{
  tokens: GoogleTokens | null;
  refreshed: boolean;
}> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_SESSION_COOKIE)?.value;
  if (!raw) return { tokens: null, refreshed: false };

  const decoded = decryptJson<GoogleTokens>(raw);
  if (!decoded?.access_token) return { tokens: null, refreshed: false };

  // Refresh 60 seconds before expiry
  if (decoded.expiry_date && decoded.expiry_date - Date.now() < 60_000) {
    const refreshed = await refreshGoogleAccessToken(decoded);
    if (refreshed) {
      return { tokens: refreshed, refreshed: true };
    }
    return { tokens: null, refreshed: false };
  }

  return { tokens: decoded, refreshed: false };
}

export function attachGoogleSessionCookie(
  res: NextResponse,
  tokens: GoogleTokens,
  isHttps: boolean
): void {
  res.cookies.set(GOOGLE_SESSION_COOKIE, encryptJson(tokens), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function clearGoogleSessionCookie(res: NextResponse): void {
  res.cookies.set(GOOGLE_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
