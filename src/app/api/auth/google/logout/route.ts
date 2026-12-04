import { NextResponse } from "next/server";
import { clearGoogleSessionCookie } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearGoogleSessionCookie(res);
  return res;
}
