import { getEnvConfig } from "./env";
import { formatMemoryForPrompt } from "./memory-store";
import { executeToolCall, ULTRON_TOOL_DECLARATIONS } from "./tools";
import type { ChatMessage, MemoryState, ToolResultPayload } from "./types";

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: { result: unknown } };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { role?: string; parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  error?: { message?: string; code?: number };
}

export interface RunBrainInput {
  message: string;
  history: Array<Pick<ChatMessage, "role" | "text">>;
  memory: MemoryState;
  accessToken?: string;
  googleConnected: boolean;
}

export interface RunBrainOutput {
  reply: string;
  mode: "gemini" | "demo";
  memory: MemoryState;
  toolResults: ToolResultPayload[];
  notice?: string;
}

function buildSystemInstruction(
  memory: MemoryState,
  googleConnected: boolean
): string {
  const now = new Date().toISOString();
  return [
    "You are ULTRON, a sharp, commanding, loyal personal voice AI assistant.",
    "Speak concisely and naturally for voice playback (usually 2 to 4 crisp sentences unless the user asks for deep detail).",
    "Never read markdown symbols, bullet syntax, or raw URLs aloud unnecessarily; keep spoken prose fluid.",
    `Current UTC time: ${now}.`,
    `Google YouTube/Calendar OAuth status: ${
      googleConnected
        ? "CONNECTED to the user's real Google account."
        : "DEMO MODE (Google account not connected yet — tools return labeled demo previews)."
    }`,
    formatMemoryForPrompt(memory),
    "When the user shares personal info (name, creator niche, preferences, stock watchlist) and long-term memory is ON, call save_memory_fact. NEVER store API keys, passwords, tokens, or sensitive secrets.",
    "For stock quotes, always mention that the analysis is informational only and not financial advice.",
  ].join("\n\n");
}

function formatNumberCompact(num: number): string {
  return new Intl.NumberFormat("en-US").format(num);
}

function inferTickerFromText(text: string): string {
  const lower = text.toLowerCase();
  const knownAliases: Array<[RegExp, string]> = [
    [/\bnvidia\b|\bnvda\b/, "NVDA"],
    [/\bapple\b|\baapl\b/, "AAPL"],
    [/\btesla\b|\btsla\b/, "TSLA"],
    [/\bgoogle\b|\balphabet\b|\bgoogl\b/, "GOOGL"],
    [/\bmicrosoft\b|\bmsft\b/, "MSFT"],
    [/\breliance\b/, "RELIANCE.NS"],
    [/\btcs\b/, "TCS.NS"],
    [/\binfosys\b|\binfy\b/, "INFY.NS"],
    [/\bnifty\b/, "^NSEI"],
    [/\bsensex\b/, "^BSESN"],
  ];
  for (const [pattern, sym] of knownAliases) {
    if (pattern.test(lower)) return sym;
  }
  const upperToken = text.match(/\b([A-Z]{2,6}(?:\.[A-Z]{2})?)\b/);
  return upperToken?.[1] || "NVDA";
}

function parseMeetingCommand(text: string): {
  summary: string;
  startIso: string;
} {
  const tomorrow = /\btomorrow\b|\bkal\b/i.test(text);
  const target = new Date();
  if (tomorrow) {
    target.setDate(target.getDate() + 1);
  }

  let hour = 16;
  let minute = 0;
  const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch) {
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2] || 0);
    const meridiem = timeMatch[3]?.toLowerCase();
    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    if (hour > 23) hour = 16;
  }
  target.setHours(hour, minute, 0, 0);

  const quoted = text.match(/["']([^"']+)["']/);
  const withMatch = text.match(
    /(?:meeting|call|sync|event)\s+(?:with|about|for|titled)\s+([a-zA-Z0-9\s-]{2,40}?)(?:\s+(?:at|tomorrow|today|on|for)\b|$)/i
  );

  const summary =
    quoted?.[1]?.trim() ||
    (withMatch?.[1] ? `Call with ${withMatch[1].trim()}` : "Ultron Scheduled Sync");

  return { summary, startIso: target.toISOString() };
}

/**
 * Smart deterministic fallback brain when GEMINI_KEY is missing or unavailable.
 * Still executes real tools (live stocks, connected Google APIs, and memory).
 */
export async function runDemoBrain(
  input: RunBrainInput,
  notice?: string
): Promise<RunBrainOutput> {
  let memory = input.memory;
  const toolResults: ToolResultPayload[] = [];
  const text = input.message.trim();
  const lower = text.toLowerCase();

  const nameFact = memory.enabled
    ? memory.facts.find(
        (f) => f.category === "profile" || f.key.toLowerCase() === "name"
      )
    : undefined;
  const addressAs = nameFact ? `, ${nameFact.value}` : "";

  // 1. Memory save / list / forget intents
  const nameMatch = text.match(
    /(?:my name is|i am|i'm|mera naam)\s+([A-Za-z][A-Za-z\s]{1,30}?)(?:[.!,]|$)/i
  );
  const nicheMatch = text.match(
    /(?:my niche is|my channel is about|i make videos on|mera niche)\s+([^.!?\n]{3,80})/i
  );
  const rememberMatch = text.match(
    /(?:remember(?:\s+that)?|save to memory|yaad rakhna)\s+(.+)/i
  );
  const forgetMatch = text.match(
    /(?:forget|delete from memory|remove memory)\s+(.+)/i
  );

  if (nameMatch || nicheMatch || rememberMatch) {
    const key = nameMatch ? "name" : nicheMatch ? "niche" : "note";
    const value = (nameMatch?.[1] || nicheMatch?.[1] || rememberMatch?.[1] || "").trim();
    const category = nameMatch ? "profile" : nicheMatch ? "niche" : "fact";

    const res = await executeToolCall(
      "save_memory_fact",
      { key, value, category },
      { accessToken: input.accessToken, memory }
    );
    memory = res.nextMemory;
    toolResults.push(res.payload);
    const memPayload = res.payload;
    return {
      reply:
        memPayload.kind === "memory_updated"
          ? memPayload.message
          : "Updated long-term memory.",
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  if (forgetMatch) {
    const res = await executeToolCall(
      "delete_memory_fact",
      { keyOrId: forgetMatch[1].trim() },
      { accessToken: input.accessToken, memory }
    );
    memory = res.nextMemory;
    toolResults.push(res.payload);
    return {
      reply:
        res.payload.kind === "memory_updated"
          ? res.payload.message
          : "Memory updated.",
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  if (/\b(what do you remember|show memory|list memory|my memory)\b/i.test(lower)) {
    const res = await executeToolCall(
      "list_memory_facts",
      {},
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    return {
      reply:
        res.payload.kind === "memory_updated"
          ? res.payload.message
          : "Checked your memory vault.",
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  // 2. Daily briefing
  if (/\b(briefing|morning update|daily summary|daily report|aaj ka update)\b/i.test(lower)) {
    const res = await executeToolCall(
      "get_daily_briefing",
      {},
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    if (res.payload.kind === "daily_briefing") {
      const b = res.payload;
      const ytText = b.youtube
        ? `Your channel ${b.youtube.channelTitle} sits at ${formatNumberCompact(
            b.youtube.subscribers
          )} subscribers.`
        : "";
      const stockText = b.stocks[0]
        ? `${b.stocks[0].symbol} is at ${b.stocks[0].price} ${b.stocks[0].currency}.`
        : "";
      return {
        reply: `${b.greeting} You have ${b.meetings.length} upcoming meeting${
          b.meetings.length === 1 ? "" : "s"
        }. ${ytText} ${stockText}`.trim(),
        mode: "demo",
        memory,
        toolResults,
        notice,
      };
    }
  }

  // 3. YouTube comments / stats / ideas
  if (/\b(comment|comments|reply|feedback)\b/i.test(lower)) {
    const res = await executeToolCall(
      "get_latest_youtube_comments",
      { maxResults: 5 },
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    const count =
      res.payload.kind === "youtube_comments" ? res.payload.comments.length : 0;
    return {
      reply: `Here are your ${count} latest YouTube comments${addressAs}.`,
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  if (/\b(idea|ideas|upload|video topic|content plan)\b/i.test(lower)) {
    const res = await executeToolCall(
      "generate_youtube_upload_ideas",
      { topicHint: text },
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    return {
      reply: `I generated 3 high-retention upload ideas tailored to your channel${addressAs}.`,
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  if (/\b(youtube|channel|subscriber|subscribers|views|stats)\b/i.test(lower)) {
    const res = await executeToolCall(
      "get_youtube_channel_stats",
      {},
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    if (res.payload.kind === "youtube_stats") {
      return {
        reply: `${res.payload.channelTitle} currently has ${formatNumberCompact(
          res.payload.subscribers
        )} subscribers and ${formatNumberCompact(
          res.payload.totalViews
        )} total views across ${res.payload.videoCount} videos.`,
        mode: "demo",
        memory,
        toolResults,
        notice,
      };
    }
  }

  // 4. Calendar create / list
  if (
    /\b(schedule|create|book|set up|add)\b.*\b(meeting|call|event|sync)\b/i.test(
      lower
    )
  ) {
    const parsed = parseMeetingCommand(text);
    const res = await executeToolCall(
      "create_calendar_meeting",
      parsed,
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    return {
      reply: `Scheduled "${parsed.summary}" for ${new Date(
        parsed.startIso
      ).toLocaleString()}.`,
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  if (/\b(calendar|meeting|meetings|schedule|agenda|calls)\b/i.test(lower)) {
    const res = await executeToolCall(
      "list_calendar_meetings",
      { daysAhead: 7 },
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    const count =
      res.payload.kind === "calendar_events" ? res.payload.events.length : 0;
    return {
      reply:
        count > 0
          ? `You have ${count} upcoming event${count === 1 ? "" : "s"} on your calendar${addressAs}.`
          : `Your calendar looks clear for the next 7 days${addressAs}.`,
      mode: "demo",
      memory,
      toolResults,
      notice,
    };
  }

  // 5. Stock quote
  if (
    /\b(stock|share|price|quote|ticker|nvda|aapl|tsla|reliance|tcs|nifty|sensex|apple|nvidia|tesla)\b/i.test(
      lower
    )
  ) {
    const symbol = inferTickerFromText(text);
    const res = await executeToolCall(
      "get_stock_quote",
      { symbol },
      { accessToken: input.accessToken, memory }
    );
    toolResults.push(res.payload);
    if (res.payload.kind === "stock_quote") {
      const q = res.payload;
      return {
        reply: `${q.name} (${q.symbol}) is trading at ${q.price} ${q.currency} (${q.changePercent >= 0 ? "+" : ""}${q.changePercent}%). ${q.analysis} Informational only, not financial advice.`,
        mode: "demo",
        memory,
        toolResults,
        notice,
      };
    }
  }

  // 6. Default Ultron greeting / capability overview
  return {
    reply: `Ultron online${addressAs}. Currently running in Demo Brain mode until GEMINI_KEY is configured. Ask me for your daily briefing, YouTube channel stats, latest comments, video ideas, Google Calendar meetings, stock quotes like NVDA or RELIANCE, or say "My name is..." to test long-term memory.`,
    mode: "demo",
    memory,
    toolResults,
    notice,
  };
}

export async function runUltronBrain(
  input: RunBrainInput
): Promise<RunBrainOutput> {
  const env = getEnvConfig();
  if (!env.geminiKey) {
    return runDemoBrain(input, "GEMINI_KEY not configured — using Demo Brain.");
  }

  let memory = input.memory;
  const toolResults: ToolResultPayload[] = [];

  const contents: GeminiContent[] = input.history.slice(-10).map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.text }],
  }));

  contents.push({
    role: "user",
    parts: [{ text: input.message }],
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiKey)}`;

  const systemInstruction = buildSystemInstruction(
    memory,
    input.googleConnected
  );

  try {
    for (let round = 0; round < 5; round++) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          tools: [{ functionDeclarations: ULTRON_TOOL_DECLARATIONS }],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 600,
          },
        }),
        signal: AbortSignal.timeout(20000),
      });

      const data = (await res.json()) as GeminiResponse;
      if (!res.ok) {
        const msg = data.error?.message || `Gemini HTTP ${res.status}`;
        throw new Error(msg);
      }

      const candidateParts = data.candidates?.[0]?.content?.parts ?? [];
      const functionCalls = candidateParts.filter((p) => p.functionCall);

      if (functionCalls.length === 0) {
        const textReply = candidateParts
          .map((p) => p.text ?? "")
          .join("\n")
          .trim();
        return {
          reply:
            textReply ||
            "Command processed, though Gemini returned an empty response.",
          mode: "gemini",
          memory,
          toolResults,
        };
      }

      contents.push({
        role: "model",
        parts: candidateParts,
      });

      const functionResponses: GeminiPart[] = [];
      for (const part of functionCalls) {
        const fc = part.functionCall!;
        try {
          const outcome = await executeToolCall(fc.name, fc.args ?? {}, {
            accessToken: input.accessToken,
            memory,
          });
          memory = outcome.nextMemory;
          toolResults.push(outcome.payload);
          functionResponses.push({
            functionResponse: {
              name: fc.name,
              response: { result: outcome.payload },
            },
          });
        } catch (err) {
          functionResponses.push({
            functionResponse: {
              name: fc.name,
              response: {
                result: {
                  error:
                    err instanceof Error ? err.message : "Tool execution failed",
                },
              },
            },
          });
        }
      }

      contents.push({
        role: "user",
        parts: functionResponses,
      });
    }

    return {
      reply: "I completed the tool lookups, ready for your next command.",
      mode: "gemini",
      memory,
      toolResults,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Gemini API error";
    return runDemoBrain(
      input,
      `Gemini fallback triggered (${errMsg.slice(0, 120)}).`
    );
  }
}
