import { NextResponse } from "next/server";
import {
  removeMemoryFact,
  resolveMemoryState,
  upsertMemoryFact,
  writeDiskMemoryState,
} from "@/lib/memory-store";
import type { MemoryCategory, MemoryState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await resolveMemoryState();
  return NextResponse.json(state);
}

export async function PATCH(req: Request) {
  let body: { enabled?: unknown; memory?: Partial<MemoryState> };
  try {
    body = (await req.json()) as {
      enabled?: unknown;
      memory?: Partial<MemoryState>;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const current = await resolveMemoryState(body.memory);
  const nextState: MemoryState = {
    ...current,
    enabled: typeof body.enabled === "boolean" ? body.enabled : !current.enabled,
    updatedAt: new Date().toISOString(),
  };

  await writeDiskMemoryState(nextState);
  return NextResponse.json(nextState);
}

export async function POST(req: Request) {
  let body: {
    key?: unknown;
    value?: unknown;
    category?: unknown;
    memory?: Partial<MemoryState>;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const current = await resolveMemoryState(body.memory);
  const outcome = await upsertMemoryFact(current, {
    key: typeof body.key === "string" ? body.key : "",
    value: typeof body.value === "string" ? body.value : "",
    category:
      typeof body.category === "string"
        ? (body.category as MemoryCategory)
        : "fact",
  });

  if (outcome.rejectedReason) {
    return NextResponse.json(
      { error: outcome.rejectedReason, state: outcome.state },
      { status: 400 }
    );
  }

  return NextResponse.json({
    state: outcome.state,
    fact: outcome.fact,
  });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const queryId = url.searchParams.get("id") || "";
  let body: { idOrKey?: string; memory?: Partial<MemoryState> } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    // Allow DELETE with query param only
  }

  const target = body.idOrKey || queryId;
  if (!target.trim()) {
    return NextResponse.json(
      { error: "Memory fact id or key is required." },
      { status: 400 }
    );
  }

  const current = await resolveMemoryState(body.memory);
  const { state, removed } = await removeMemoryFact(current, target);
  return NextResponse.json({ state, removed });
}
