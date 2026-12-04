import { NextResponse } from "next/server";
import { getEnvConfig } from "@/lib/env";

export const dynamic = "force-dynamic";

function sanitizeForSpeech(input: string): string {
  return input
    .replace(/[*_`#>~]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export async function POST(req: Request) {
  let body: { text?: unknown };
  try {
    body = (await req.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const spokenText = sanitizeForSpeech(
    typeof body.text === "string" ? body.text : ""
  );
  if (!spokenText) {
    return NextResponse.json({ error: "Text is required." }, { status: 400 });
  }

  const env = getEnvConfig();
  if (!env.elevenLabsKey || !env.voiceId) {
    return NextResponse.json({
      fallback: true,
      reason:
        "ELEVENLABS_KEY or VOICE_ID is not set — using browser speech fallback.",
    });
  }

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
        env.voiceId
      )}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": env.elevenLabsKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: spokenText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.52,
            similarity_boost: 0.78,
            style: 0.18,
            use_speaker_boost: true,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const errDetail = await res.text().catch(() => "");
      const hint =
        res.status === 401
          ? "ElevenLabs 401: Check ELEVENLABS_KEY and VOICE_ID."
          : res.status === 429
            ? "ElevenLabs quota exceeded: falling back to browser voice."
            : `ElevenLabs error (${res.status}): ${errDetail.slice(0, 100)}`;

      return NextResponse.json({
        fallback: true,
        reason: hint,
      });
    }

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({
      fallback: true,
      reason: "ElevenLabs request timed out — using browser speech fallback.",
    });
  }
}
