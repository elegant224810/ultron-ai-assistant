import { NextResponse } from "next/server";
import { getEnvConfig } from "@/lib/env";
import {
  attachGoogleSessionCookie,
  getValidGoogleTokens,
} from "@/lib/google-oauth";
import type { IntegrationStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const env = getEnvConfig();
  const { tokens, refreshed } = await getValidGoogleTokens();
  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  const status: IntegrationStatus = {
    geminiConfigured: Boolean(env.geminiKey),
    elevenLabsConfigured: Boolean(env.elevenLabsKey && env.voiceId),
    googleOAuthConfigured: Boolean(env.googleClientId && env.googleClientSecret),
    googleConnected: Boolean(tokens?.access_token),
    googleEmail: tokens?.email,
    googleName: tokens?.name,
    model: env.geminiModel,
    demoFallbackActive:
      !env.geminiKey || !env.elevenLabsKey || !env.voiceId || !tokens,
  };

  const res = NextResponse.json(status);
  if (refreshed && tokens) {
    attachGoogleSessionCookie(res, tokens, isHttps);
  }
  return res;
}
