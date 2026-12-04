import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const testDataDir = path.join(os.tmpdir(), `ultron-test-${process.pid}`);
process.env.ULTRON_DATA_DIR = testDataDir;

test.after(async () => {
  await fs.rm(testDataDir, { recursive: true, force: true }).catch(() => {});
});
import { decryptJson, encryptJson, safeEqual } from "../src/lib/crypto";
import { runDemoBrain, runUltronBrain } from "../src/lib/gemini";
import {
  containsSensitiveData,
  createDefaultMemoryState,
  formatMemoryForPrompt,
  removeMemoryFact,
  upsertMemoryFact,
} from "../src/lib/memory-store";
import { getDailyBriefing } from "../src/lib/tools/briefing";
import { createCalendarMeeting, listCalendarMeetings } from "../src/lib/tools/calendar";
import { getStockQuote, normalizeTickerSymbol } from "../src/lib/tools/stocks";
import {
  generateYouTubeUploadIdeas,
  getLatestYouTubeComments,
  getYouTubeChannelStats,
} from "../src/lib/tools/youtube";

test("AES-256-GCM cookie encryption round-trip and tamper rejection", () => {
  const payload = { access_token: "tok_123", expiry_date: 9999999999999, email: "u@example.com" };
  const token = encryptJson(payload);
  assert.equal(token.split(".").length, 3);

  const decoded = decryptJson<typeof payload>(token);
  assert.deepEqual(decoded, payload);

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(decryptJson(tampered), null);
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
});

test("memory guardrail rejects API keys, tokens, and credentials", () => {
  assert.equal(
    containsSensitiveData("key: AIzaSyDummyTestKey1234567890ABCDEFG").sensitive,
    true
  );
  assert.equal(
    containsSensitiveData("elevenlabs sk_1234567890abcdef123456").sensitive,
    true
  );
  assert.equal(
    containsSensitiveData("password=supersecretpass").sensitive,
    true
  );
  assert.equal(
    containsSensitiveData("My niche is AI developer tools and robotics").sensitive,
    false
  );
});

test("memory lifecycle: save, overwrite by key, toggle OFF guard, and delete", async () => {
  let state = createDefaultMemoryState();

  const saved = await upsertMemoryFact(state, {
    key: "name",
    value: "Kunal",
    category: "profile",
  });
  assert.ok(saved.fact);
  state = saved.state;
  assert.equal(state.facts.length, 1);

  // Case-insensitive overwrite
  const updated = await upsertMemoryFact(state, {
    key: "Name",
    value: "Kunal S.",
    category: "profile",
  });
  state = updated.state;
  assert.equal(state.facts.length, 1);
  assert.equal(state.facts[0].value, "Kunal S.");
  assert.match(formatMemoryForPrompt(state), /Kunal S\./);

  // Disabled memory blocks new writes
  const disabledState = { ...state, enabled: false };
  const blocked = await upsertMemoryFact(disabledState, {
    key: "niche",
    value: "AI",
  });
  assert.ok(blocked.rejectedReason);
  assert.match(formatMemoryForPrompt(disabledState), /Memory is OFF/i);

  // Delete by key
  const deleted = await removeMemoryFact(state, "name");
  assert.equal(deleted.removed, true);
  assert.equal(deleted.state.facts.length, 0);
});

test("stock ticker normalization and informational disclaimer", async () => {
  assert.equal(normalizeTickerSymbol("nvidia"), "NVDA");
  assert.equal(normalizeTickerSymbol("Reliance"), "RELIANCE.NS");
  assert.throws(() => normalizeTickerSymbol("BAD TICKER!@#"), /Invalid stock ticker/);

  // Stub fetch to ensure offline fallback still works deterministically in test
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("offline");
  }) as typeof fetch;

  try {
    const quote = await getStockQuote("NVDA");
    assert.equal(quote.symbol, "NVDA");
    assert.equal(quote.demo, true);
    assert.match(quote.disclaimer, /not financial advice/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("YouTube & Calendar tools in demo mode and input validation", async () => {
  const stats = await getYouTubeChannelStats(undefined);
  assert.equal(stats.demo, true);
  assert.ok(stats.subscribers > 0);

  const comments = await getLatestYouTubeComments(undefined, 3);
  assert.equal(comments.demo, true);
  assert.ok(comments.comments.length > 0);

  const mem = {
    enabled: true,
    facts: [
      {
        id: "1",
        key: "niche",
        value: "Robotics & Python",
        category: "niche" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  };
  const ideas = await generateYouTubeUploadIdeas(undefined, mem);
  assert.equal(ideas.niche, "Robotics & Python");
  assert.equal(ideas.ideas.length, 3);

  const events = await listCalendarMeetings(undefined, 7);
  assert.equal(events.demo, true);
  assert.ok(events.events.length > 0);

  await assert.rejects(
    () => createCalendarMeeting(undefined, { summary: "", startIso: "2026-12-05T10:00:00Z" }),
    /required/i
  );
  await assert.rejects(
    () => createCalendarMeeting(undefined, { summary: "Sync", startIso: "not-a-date" }),
    /Invalid start time/i
  );

  const created = await createCalendarMeeting(undefined, {
    summary: "Ultron Demo Call",
    startIso: "2026-12-05T10:00:00Z",
  });
  assert.equal(created.demo, true);
  assert.equal(created.event.summary, "Ultron Demo Call");
});

test("daily briefing & demo brain memory/tool routing", async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("offline");
  }) as typeof fetch;

  try {
    let mem = createDefaultMemoryState();
    const res1 = await runDemoBrain({
      message: "My name is Alex",
      history: [],
      memory: mem,
      googleConnected: false,
    });
    mem = res1.memory;
    assert.equal(mem.facts[0]?.value, "Alex");

    const briefing = await getDailyBriefing({ memory: mem });
    assert.match(briefing.greeting, /Alex/);
    assert.ok(briefing.stocks.length >= 2);

    const res2 = await runDemoBrain({
      message: "Show my latest YouTube comments",
      history: [],
      memory: mem,
      googleConnected: false,
    });
    assert.equal(res2.toolResults[0]?.kind, "youtube_comments");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Gemini multi-turn tool calling loop executes tools and returns reply", async () => {
  const prevKey = process.env.GEMINI_KEY;
  process.env.GEMINI_KEY = "test-gemini-key";

  let callCount = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("generativelanguage.googleapis.com")) {
      callCount++;
      if (callCount === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  role: "model",
                  parts: [
                    {
                      functionCall: {
                        name: "save_memory_fact",
                        args: {
                          key: "niche",
                          value: "AI Automation",
                          category: "niche",
                        },
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                role: "model",
                parts: [{ text: "Saved your niche as AI Automation." }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error(`Unexpected fetch: ${url}`);
  }) as typeof fetch;

  try {
    const out = await runUltronBrain({
      message: "Remember my niche is AI Automation",
      history: [],
      memory: createDefaultMemoryState(),
      googleConnected: false,
    });
    assert.equal(out.mode, "gemini");
    assert.equal(callCount, 2);
    assert.equal(out.memory.facts[0]?.value, "AI Automation");
    assert.equal(out.toolResults[0]?.kind, "memory_updated");
    assert.match(out.reply, /AI Automation/);
  } finally {
    globalThis.fetch = origFetch;
    if (prevKey === undefined) {
      delete process.env.GEMINI_KEY;
    } else {
      process.env.GEMINI_KEY = prevKey;
    }
  }
});
