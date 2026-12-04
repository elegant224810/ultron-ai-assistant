import { NextResponse } from "next/server";
import {
  attachGoogleSessionCookie,
  getValidGoogleTokens,
} from "@/lib/google-oauth";
import { resolveMemoryState } from "@/lib/memory-store";
import { executeToolCall } from "@/lib/tools";
import type { MemoryState } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_DIRECT_TOOLS = new Set([
  "get_daily_briefing",
  "get_youtube_channel_stats",
  "get_latest_youtube_comments",
  "generate_youtube_upload_ideas",
  "list_calendar_meetings",
  "create_calendar_meeting",
  "get_stock_quote",
]);

export async function POST(req: Request) {
  let body: {
    tool?: unknown;
    args?: Record<string, unknown>;
    memory?: Partial<MemoryState>;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const toolName = typeof body.tool === "string" ? body.tool : "";
  if (!ALLOWED_DIRECT_TOOLS.has(toolName)) {
    return NextResponse.json(
      { error: `Tool "${toolName}" is not available for direct execution.` },
      { status: 400 }
    );
  }

  const memory = await resolveMemoryState(body.memory);
  const { tokens, refreshed } = await getValidGoogleTokens();
  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  try {
    const { payload, nextMemory } = await executeToolCall(
      toolName,
      body.args ?? {},
      {
        accessToken: tokens?.access_token,
        memory,
      }
    );
    const res = NextResponse.json({ payload, memory: nextMemory });
    if (refreshed && tokens) {
      attachGoogleSessionCookie(res, tokens, isHttps);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to execute Ultron tool.",
      },
      { status: 500 }
    );
  }
}
