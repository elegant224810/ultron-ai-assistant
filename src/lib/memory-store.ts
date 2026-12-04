import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { MemoryCategory, MemoryFact, MemoryState } from "./types";

const MAX_FACTS = 50;
const MAX_KEY_LEN = 60;
const MAX_VALUE_LEN = 280;

function getMemoryFilePath(): { dataDir: string; memoryFile: string } {
  const dataDir =
    process.env.ULTRON_DATA_DIR?.trim() ||
    path.join(process.cwd(), ".ultron-data");
  return {
    dataDir,
    memoryFile: path.join(dataDir, "memory.json"),
  };
}

const SENSITIVE_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /AIza[0-9A-Za-z_-]{20,}/, label: "Google/Gemini API key" },
  { regex: /\bsk-[A-Za-z0-9_-]{16,}\b/, label: "API secret key" },
  { regex: /\bsk_[A-Za-z0-9]{16,}\b/, label: "ElevenLabs/service API key" },
  { regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/, label: "GitHub token" },
  { regex: /\bya29\.[0-9A-Za-z_-]{20,}\b/, label: "Google OAuth token" },
  { regex: /\bBearer\s+[A-Za-z0-9._-]{16,}/i, label: "Bearer token" },
  {
    regex: /\b(password|passcode|pin|otp|client_secret|private_key)\s*[:=]\s*\S+/i,
    label: "Credential or password",
  },
  {
    regex: /\b(?:\d[ -]*?){13,16}\b/,
    label: "Payment card or sensitive numeric identifier",
  },
];

export function containsSensitiveData(text: string): {
  sensitive: boolean;
  reason?: string;
} {
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.regex.test(text)) {
      return {
        sensitive: true,
        reason: `Blocked storing ${pattern.label} in long-term memory. Keep secrets in .env only.`,
      };
    }
  }
  return { sensitive: false };
}

export function createDefaultMemoryState(): MemoryState {
  return {
    enabled: true,
    facts: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeCategory(category?: string): MemoryCategory {
  switch (category) {
    case "profile":
    case "niche":
    case "preference":
    case "watchlist":
    case "fact":
      return category;
    default:
      return "fact";
  }
}

export function sanitizeMemoryState(input?: Partial<MemoryState> | null): MemoryState {
  if (!input || typeof input !== "object") {
    return createDefaultMemoryState();
  }

  const enabled = typeof input.enabled === "boolean" ? input.enabled : true;
  const rawFacts = Array.isArray(input.facts) ? input.facts : [];
  const deduped = new Map<string, MemoryFact>();

  for (const item of rawFacts) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.key ?? "").trim().slice(0, MAX_KEY_LEN);
    const value = String(item.value ?? "").trim().slice(0, MAX_VALUE_LEN);
    if (!key || !value) continue;
    if (containsSensitiveData(`${key}: ${value}`).sensitive) continue;

    const normalizedKey = key.toLowerCase();
    deduped.set(normalizedKey, {
      id: typeof item.id === "string" && item.id ? item.id : crypto.randomUUID(),
      key,
      value,
      category: normalizeCategory(item.category),
      updatedAt:
        typeof item.updatedAt === "string" && item.updatedAt
          ? item.updatedAt
          : new Date().toISOString(),
    });
  }

  return {
    enabled,
    facts: Array.from(deduped.values()).slice(-MAX_FACTS),
    updatedAt:
      typeof input.updatedAt === "string" && input.updatedAt
        ? input.updatedAt
        : new Date().toISOString(),
  };
}

function isReadOnlyFsError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

export async function readDiskMemoryState(): Promise<MemoryState | null> {
  try {
    const { memoryFile } = getMemoryFilePath();
    const raw = await fs.readFile(memoryFile, "utf8");
    return sanitizeMemoryState(JSON.parse(raw) as Partial<MemoryState>);
  } catch {
    return null;
  }
}

export async function writeDiskMemoryState(state: MemoryState): Promise<boolean> {
  try {
    const { dataDir, memoryFile } = getMemoryFilePath();
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(memoryFile, JSON.stringify(state, null, 2), "utf8");
    return true;
  } catch (error) {
    if (isReadOnlyFsError(error)) {
      return false;
    }
    return false;
  }
}

/**
 * Resolves memory state across local disk (dev) and client-synced state (stateless Vercel).
 */
export async function resolveMemoryState(
  clientState?: Partial<MemoryState> | null
): Promise<MemoryState> {
  const disk = await readDiskMemoryState();
  if (clientState && (clientState.facts?.length || typeof clientState.enabled === "boolean")) {
    const sanitizedClient = sanitizeMemoryState(clientState);
    // Prefer whichever has more recent updates or merge if disk had facts and client was empty
    if (!disk) {
      return sanitizedClient;
    }
    if (sanitizedClient.facts.length === 0 && disk.facts.length > 0) {
      return {
        ...disk,
        enabled: sanitizedClient.enabled,
      };
    }
    const clientTime = Date.parse(sanitizedClient.updatedAt) || 0;
    const diskTime = Date.parse(disk.updatedAt) || 0;
    return clientTime >= diskTime ? sanitizedClient : disk;
  }
  return disk ?? createDefaultMemoryState();
}

export async function upsertMemoryFact(
  current: MemoryState,
  params: { key: string; value: string; category?: MemoryCategory }
): Promise<{
  state: MemoryState;
  fact?: MemoryFact;
  rejectedReason?: string;
}> {
  if (!current.enabled) {
    return {
      state: current,
      rejectedReason: "Long-term memory is currently OFF in Settings.",
    };
  }

  const key = params.key.trim().slice(0, MAX_KEY_LEN);
  const value = params.value.trim().slice(0, MAX_VALUE_LEN);
  if (!key || !value) {
    return {
      state: current,
      rejectedReason: "Both memory key and value are required.",
    };
  }

  const sensitivityCheck = containsSensitiveData(`${key}: ${value}`);
  if (sensitivityCheck.sensitive) {
    return {
      state: current,
      rejectedReason: sensitivityCheck.reason,
    };
  }

  const now = new Date().toISOString();
  const normalizedKey = key.toLowerCase();
  const existingIdx = current.facts.findIndex(
    (f) => f.key.toLowerCase() === normalizedKey
  );

  const fact: MemoryFact = {
    id: existingIdx >= 0 ? current.facts[existingIdx].id : crypto.randomUUID(),
    key,
    value,
    category: normalizeCategory(params.category),
    updatedAt: now,
  };

  const nextFacts = [...current.facts];
  if (existingIdx >= 0) {
    nextFacts[existingIdx] = fact;
  } else {
    nextFacts.push(fact);
  }

  const nextState: MemoryState = {
    enabled: current.enabled,
    facts: nextFacts.slice(-MAX_FACTS),
    updatedAt: now,
  };

  await writeDiskMemoryState(nextState);
  return { state: nextState, fact };
}

export async function removeMemoryFact(
  current: MemoryState,
  idOrKey: string
): Promise<{ state: MemoryState; removed: boolean }> {
  const needle = idOrKey.trim().toLowerCase();
  const nextFacts = current.facts.filter(
    (f) => f.id.toLowerCase() !== needle && f.key.toLowerCase() !== needle
  );

  const removed = nextFacts.length !== current.facts.length;
  const nextState: MemoryState = {
    enabled: current.enabled,
    facts: nextFacts,
    updatedAt: new Date().toISOString(),
  };

  if (removed) {
    await writeDiskMemoryState(nextState);
  }
  return { state: nextState, removed };
}

export function formatMemoryForPrompt(memory: MemoryState): string {
  if (!memory.enabled) {
    return "Long-term memory is OFF. Do not claim to remember persistent personal facts across sessions.";
  }
  if (memory.facts.length === 0) {
    return "Long-term memory is ON, but no personal facts are saved yet. When the user tells you their name, niche, preferences, or stock watchlist, proactively save them using save_memory_fact.";
  }

  const lines = memory.facts.map(
    (f) => `- [${f.category}] ${f.key}: ${f.value}`
  );
  return `Long-term memory is ON. Recall and personalize using these facts:\n${lines.join("\n")}`;
}
