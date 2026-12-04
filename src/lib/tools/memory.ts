import { removeMemoryFact, upsertMemoryFact } from "../memory-store";
import type { MemoryCategory, MemoryState, MemoryUpdatedData } from "../types";

export async function toolSaveMemoryFact(
  memory: MemoryState,
  args: { key: string; value: string; category?: MemoryCategory }
): Promise<{ nextMemory: MemoryState; result: MemoryUpdatedData }> {
  const outcome = await upsertMemoryFact(memory, args);

  if (outcome.rejectedReason) {
    return {
      nextMemory: outcome.state,
      result: {
        kind: "memory_updated",
        action: memory.enabled ? "rejected" : "disabled",
        message: outcome.rejectedReason,
        factsCount: outcome.state.facts.length,
      },
    };
  }

  return {
    nextMemory: outcome.state,
    result: {
      kind: "memory_updated",
      action: "saved",
      message: `Saved "${outcome.fact?.key}: ${outcome.fact?.value}" to long-term memory.`,
      fact: outcome.fact,
      factsCount: outcome.state.facts.length,
    },
  };
}

export async function toolDeleteMemoryFact(
  memory: MemoryState,
  idOrKey: string
): Promise<{ nextMemory: MemoryState; result: MemoryUpdatedData }> {
  const { state, removed } = await removeMemoryFact(memory, idOrKey);
  return {
    nextMemory: state,
    result: {
      kind: "memory_updated",
      action: "deleted",
      message: removed
        ? `Removed "${idOrKey}" from long-term memory.`
        : `No memory entry matched "${idOrKey}".`,
      factsCount: state.facts.length,
    },
  };
}

export function toolListMemoryFacts(memory: MemoryState): MemoryUpdatedData {
  if (!memory.enabled) {
    return {
      kind: "memory_updated",
      action: "disabled",
      message: "Long-term memory is currently OFF. Enable it in Settings.",
      factsCount: memory.facts.length,
    };
  }
  return {
    kind: "memory_updated",
    action: "listed",
    message:
      memory.facts.length === 0
        ? "No facts stored in long-term memory yet."
        : memory.facts.map((f) => `${f.key}: ${f.value}`).join(" | "),
    factsCount: memory.facts.length,
  };
}
