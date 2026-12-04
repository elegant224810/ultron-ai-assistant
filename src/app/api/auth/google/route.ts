import { NextResponse } from "next/server";
import { generateOAuthState } from "@/lib/crypto";
import {
  getEnvConfig,
  resolveBaseUrl,
  resolveGoogleRedirectUri,
} from "@/lib/env";
import {
  buildGoogleAuthUrl,
  GOOGLE_OAUTH_STATE_COOKIE,
} from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const env = getEnvConfig();
  const baseUrl = resolveBaseUrl(req);

  if (!env.googleClientId || !env.googleClientSecret) {
    return NextResponse.redirect(
      `${baseUrl}/?oauth_error=missing_google_env`,
      { status: 302 }
    );
  }

  const state = generateOAuthState();
  const redirectUri = resolveGoogleRedirectUri(req);
  const authUrl = buildGoogleAuthUrl(state, redirectUri);

  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  const res = NextResponse.redirect(authUrl, { status: 302 });
  res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 600,
  });
  return res;
}
