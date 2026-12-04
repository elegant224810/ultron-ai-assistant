import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { resolveBaseUrl, resolveGoogleRedirectUri } from "@/lib/env";
import {
  attachGoogleSessionCookie,
  exchangeCodeForTokens,
  GOOGLE_OAUTH_STATE_COOKIE,
} from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const baseUrl = resolveBaseUrl(req);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${baseUrl}/?oauth_error=${encodeURIComponent(oauthError)}`,
      { status: 302 }
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || !safeEqual(state, expectedState)) {
    return NextResponse.redirect(`${baseUrl}/?oauth_error=invalid_state`, {
      status: 302,
    });
  }

  try {
    const redirectUri = resolveGoogleRedirectUri(req);
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    const isHttps =
      req.url.startsWith("https://") ||
      req.headers.get("x-forwarded-proto") === "https";

    const res = NextResponse.redirect(`${baseUrl}/?oauth=connected`, {
      status: 302,
    });
    attachGoogleSessionCookie(res, tokens, isHttps);
    res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return res;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "oauth_token_exchange_failed";
    return NextResponse.redirect(
      `${baseUrl}/?oauth_error=${encodeURIComponent(message)}`,
      { status: 302 }
    );
  }
}
