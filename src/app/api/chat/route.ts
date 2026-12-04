import { NextResponse } from "next/server";
import { runUltronBrain } from "@/lib/gemini";
import {
  attachGoogleSessionCookie,
  getValidGoogleTokens,
} from "@/lib/google-oauth";
import { resolveMemoryState } from "@/lib/memory-store";
import type { ChatMessage, MemoryState } from "@/lib/types";

export const dynamic = "force-dynamic";

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  memory?: Partial<MemoryState>;
}

export async function POST(req: Request) {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
  if (!rawMessage) {
    return NextResponse.json(
      { error: "Message text is required." },
      { status: 400 }
    );
  }
  if (rawMessage.length > 2000) {
    return NextResponse.json(
      { error: "Message exceeds 2000 character limit." },
      { status: 400 }
    );
  }

  const history: Array<Pick<ChatMessage, "role" | "text">> = Array.isArray(
    body.history
  )
    ? body.history
        .filter(
          (item): item is { role: "user" | "assistant"; text: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { text?: unknown }).text === "string"
        )
        .slice(-12)
    : [];

  const memory = await resolveMemoryState(body.memory);
  const { tokens, refreshed } = await getValidGoogleTokens();
  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  const result = await runUltronBrain({
    message: rawMessage,
    history,
    memory,
    accessToken: tokens?.access_token,
    googleConnected: Boolean(tokens?.access_token),
  });

  const res = NextResponse.json(result);
  if (refreshed && tokens) {
    attachGoogleSessionCookie(res, tokens, isHttps);
  }
  return res;
}
