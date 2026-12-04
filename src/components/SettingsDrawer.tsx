"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  LogOut,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type {
  IntegrationStatus,
  MemoryCategory,
  MemoryState,
} from "@/lib/types";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  memory: MemoryState;
  onToggleMemory: (enabled: boolean) => Promise<void>;
  onAddMemoryFact: (input: {
    key: string;
    value: string;
    category: MemoryCategory;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMemoryFact: (id: string) => Promise<void>;
  status: IntegrationStatus | null;
  onDisconnectGoogle: () => Promise<void>;
}

export function SettingsDrawer({
  open,
  onClose,
  memory,
  onToggleMemory,
  onAddMemoryFact,
  onDeleteMemoryFact,
  status,
  onDisconnectGoogle,
}: SettingsDrawerProps) {
  const [factKey, setFactKey] = useState("");
  const [factValue, setFactValue] = useState("");
  const [factCategory, setFactCategory] = useState<MemoryCategory>("profile");
  const [factError, setFactError] = useState<string | null>(null);
  const [savingFact, setSavingFact] = useState(false);
  const [redirectUri, setRedirectUri] = useState(
    "http://localhost:3000/api/auth/google/callback"
  );
  const [copiedUri, setCopiedUri] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setRedirectUri(`${window.location.origin}/api/auth/google/callback`);
    }
  }, [open]);

  if (!open) return null;

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFactError(null);
    if (!factKey.trim() || !factValue.trim()) {
      setFactError("Both key and value are required.");
      return;
    }
    setSavingFact(true);
    const res = await onAddMemoryFact({
      key: factKey.trim(),
      value: factValue.trim(),
      category: factCategory,
    });
    setSavingFact(false);
    if (!res.ok) {
      setFactError(res.error || "Could not save memory fact.");
      return;
    }
    setFactKey("");
    setFactValue("");
  };

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-red-900/70 bg-[#0d0407] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-red-950 px-5 py-4">
          <div>
            <h2 className="text-base font-bold tracking-wide text-white">
              ULTRON CONTROL DECK
            </h2>
            <p className="text-xs text-ultron-muted">
              Long-term memory, Google OAuth & API health
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg border border-red-900/60 p-2 text-red-200 hover:bg-red-950/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* 1. Long-Term Memory Section */}
          <section className="rounded-2xl border border-red-900/60 bg-[#14060b] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Brain className="h-5 w-5 text-red-400" />
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Long-Term Memory
                  </h3>
                  <p className="text-xs text-ultron-muted">
                    Remember your name, niche, preferences & watchlist
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={memory.enabled}
                onClick={() => void onToggleMemory(!memory.enabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                  memory.enabled
                    ? "border-red-400 bg-red-600"
                    : "border-red-900 bg-[#240a11]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    memory.enabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Never store API keys, passwords, or sensitive credentials in
                memory. Keep secrets in <code>.env</code> / Vercel env vars.
              </span>
            </div>

            {/* Add Memory Form */}
            <form onSubmit={handleAddFact} className="mt-3 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={factKey}
                  onChange={(e) => setFactKey(e.target.value)}
                  placeholder="Key (e.g. name)"
                  disabled={!memory.enabled}
                  className="col-span-2 rounded-lg border border-red-900/70 bg-[#0d0407] px-3 py-2 text-xs text-white placeholder:text-ultron-muted/60 focus:border-red-500 focus:outline-none disabled:opacity-50"
                />
                <select
                  value={factCategory}
                  onChange={(e) =>
                    setFactCategory(e.target.value as MemoryCategory)
                  }
                  disabled={!memory.enabled}
                  className="rounded-lg border border-red-900/70 bg-[#0d0407] px-2 py-2 text-xs text-red-100 focus:border-red-500 focus:outline-none disabled:opacity-50"
                >
                  <option value="profile">Profile</option>
                  <option value="niche">Niche</option>
                  <option value="preference">Preference</option>
                  <option value="watchlist">Watchlist</option>
                  <option value="fact">Fact</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={factValue}
                  onChange={(e) => setFactValue(e.target.value)}
                  placeholder="Value (e.g. Kunal / AI Creator Tools / NVDA, RELIANCE.NS)"
                  disabled={!memory.enabled}
                  className="flex-1 rounded-lg border border-red-900/70 bg-[#0d0407] px-3 py-2 text-xs text-white placeholder:text-ultron-muted/60 focus:border-red-500 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!memory.enabled || savingFact}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
              {factError && (
                <p className="text-xs text-rose-400">{factError}</p>
              )}
            </form>

            {/* Stored Facts List */}
            <div className="mt-3 space-y-1.5">
              {memory.facts.length === 0 ? (
                <p className="py-2 text-center text-xs text-ultron-muted">
                  No facts stored yet.
                </p>
              ) : (
                memory.facts.map((fact) => (
                  <div
                    key={fact.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-red-950/80 bg-[#1a080e] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-red-400">
                          [{fact.category}]
                        </span>
                        <span className="font-semibold text-white">
                          {fact.key}
                        </span>
                      </div>
                      <div className="truncate text-red-100/85">
                        {fact.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteMemoryFact(fact.id)}
                      aria-label={`Delete ${fact.key}`}
                      className="shrink-0 rounded-md p-1.5 text-ultron-muted hover:bg-red-950 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 2. Google Account OAuth (YouTube + Calendar) */}
          <section className="rounded-2xl border border-red-900/60 bg-[#14060b] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Google YouTube & Calendar
                </h3>
                <p className="text-xs text-ultron-muted">
                  {status?.googleConnected
                    ? `Connected as ${status.googleEmail || "Google User"}`
                    : "Connect your Google account for live channel stats & Calendar"}
                </p>
              </div>
              {status?.googleConnected ? (
                <button
                  type="button"
                  onClick={() => void onDisconnectGoogle()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-800 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200 hover:bg-red-900/70"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <a
                  href="/api/auth/google"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition ${
                    status?.googleOAuthConfigured
                      ? "bg-red-600 hover:bg-red-500"
                      : "border border-red-900/70 bg-[#1e0a11] text-ultron-muted"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Connect Google</span>
                </a>
              )}
            </div>

            <div className="mt-3 rounded-lg border border-red-950/80 bg-[#0d0407] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase text-ultron-muted">
                  Google Cloud OAuth Redirect URI
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUri()}
                  className="inline-flex items-center gap-1 text-[11px] text-red-300 hover:text-white"
                >
                  {copiedUri ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <code className="mt-1 block break-all font-mono text-[11px] text-red-200">
                {redirectUri}
              </code>
            </div>
          </section>

          {/* 3. API & Environment Checklist */}
          <section className="rounded-2xl border border-red-900/60 bg-[#14060b] p-4">
            <h3 className="text-sm font-semibold text-white">
              Integrations & Diagnostics
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {[
                {
                  label: "Gemini Brain (GEMINI_KEY)",
                  ok: Boolean(status?.geminiConfigured),
                  fallback: "Demo Brain active (still runs live stocks & tools)",
                },
                {
                  label: "ElevenLabs Voice (ELEVENLABS_KEY + VOICE_ID)",
                  ok: Boolean(status?.elevenLabsConfigured),
                  fallback: "Browser Web Speech TTS fallback active",
                },
                {
                  label: "Google OAuth Env (GOOGLE_CLIENT_ID + SECRET)",
                  ok: Boolean(status?.googleOAuthConfigured),
                  fallback: "YouTube & Calendar run in Demo Preview mode",
                },
                {
                  label: "Google Account Session",
                  ok: Boolean(status?.googleConnected),
                  fallback: "Click Connect Google above after adding OAuth env",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-start justify-between gap-3 rounded-lg border border-red-950/80 bg-[#1a080e] px-3 py-2"
                >
                  <div>
                    <div className="font-medium text-red-100">{item.label}</div>
                    {!item.ok && (
                      <div className="mt-0.5 text-[11px] text-amber-300/90">
                        {item.fallback}
                      </div>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      item.ok
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {item.ok && <CheckCircle2 className="h-3 w-3" />}
                    {item.ok ? "READY" : "FALLBACK"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
