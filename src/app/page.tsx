"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Brain, Settings, ShieldAlert, Trash2 } from "lucide-react";
import { ChatFeed } from "@/components/ChatFeed";
import { QuickActions } from "@/components/QuickActions";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { UltronCore } from "@/components/UltronCore";
import { VoiceControls } from "@/components/VoiceControls";
import type {
  ChatMessage,
  CoreState,
  IntegrationStatus,
  MemoryCategory,
  MemoryState,
  ToolResultPayload,
} from "@/lib/types";

const MEMORY_STORAGE_KEY = "ultron_memory_v1";

function createInitialMemory(): MemoryState {
  return {
    enabled: true,
    facts: [],
    updatedAt: new Date().toISOString(),
  };
}

function summarizeToolPayload(payload: ToolResultPayload): string {
  switch (payload.kind) {
    case "youtube_stats":
      return `${payload.channelTitle} has ${payload.subscribers.toLocaleString()} subscribers and ${payload.totalViews.toLocaleString()} total views across ${payload.videoCount} videos.`;
    case "youtube_comments":
      return `Loaded ${payload.comments.length} recent YouTube comment${
        payload.comments.length === 1 ? "" : "s"
      }.`;
    case "youtube_ideas":
      return `Generated ${payload.ideas.length} upload ideas for ${payload.niche}.`;
    case "calendar_events":
      return payload.events.length > 0
        ? `You have ${payload.events.length} upcoming meeting${
            payload.events.length === 1 ? "" : "s"
          } (${payload.rangeLabel}).`
        : `No meetings scheduled for ${payload.rangeLabel.toLowerCase()}.`;
    case "calendar_created":
      return `Meeting "${payload.event.summary}" scheduled.`;
    case "stock_quote":
      return `${payload.name} (${payload.symbol}) is at ${payload.price} ${payload.currency} (${
        payload.changePercent >= 0 ? "+" : ""
      }${payload.changePercent}%). ${payload.analysis} ${payload.disclaimer}`;
    case "memory_updated":
      return payload.message;
    case "daily_briefing":
      return `${payload.greeting} ${payload.meetings.length} upcoming meetings loaded.`;
  }
}

export default function UltronHomePage() {
  const [coreState, setCoreState] = useState<CoreState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [pushToTalkSignal, setPushToTalkSignal] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [memory, setMemory] = useState<MemoryState>(createInitialMemory);
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const speechIntervalRef = useRef<number | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const stopSpeaking = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechIntervalRef.current !== null) {
      window.clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setAudioLevel(0);
    setCoreState((prev) => (prev === "speaking" ? "idle" : prev));
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setCoreState("idle");
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            /en/i.test(v.lang) &&
            /(daniel|alex|google uk english male|david|mark|rishi)/i.test(
              v.name
            )
        ) || voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      utter.pitch = 0.85;
      utter.rate = 1.02;

      setCoreState("speaking");
      let phase = 0;
      speechIntervalRef.current = window.setInterval(() => {
        phase += 0.45;
        const pulse =
          0.35 + Math.abs(Math.sin(phase)) * 0.45 + Math.random() * 0.15;
        setAudioLevel(Math.min(1, pulse));
      }, 65);

      utter.onend = () => {
        if (speechIntervalRef.current !== null) {
          window.clearInterval(speechIntervalRef.current);
          speechIntervalRef.current = null;
        }
        setAudioLevel(0);
        setCoreState("idle");
      };

      utter.onerror = () => {
        if (speechIntervalRef.current !== null) {
          window.clearInterval(speechIntervalRef.current);
          speechIntervalRef.current = null;
        }
        setAudioLevel(0);
        setCoreState("idle");
      };

      window.speechSynthesis.speak(utter);
    },
    []
  );

  const speakText = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      stopSpeaking();
      setCoreState("speaking");

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || contentType.includes("application/json")) {
          const data = (await res.json().catch(() => ({}))) as {
            fallback?: boolean;
            reason?: string;
          };
          if (data.reason && status?.elevenLabsConfigured) {
            setBanner(data.reason);
          }
          speakWithBrowserFallback(text);
          return;
        }

        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const audio = new Audio(objectUrl);
        audioRef.current = audio;

        // Attach Web Audio analyser so Ultron core pulses with live audio energy
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext;
          if (AudioCtx) {
            const ctx = audioCtxRef.current || new AudioCtx();
            audioCtxRef.current = ctx;
            if (ctx.state === "suspended") {
              await ctx.resume();
            }
            const source = ctx.createMediaElementSource(audio);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 128;
            source.connect(analyser);
            analyser.connect(ctx.destination);

            const bins = new Uint8Array(analyser.frequencyBinCount);
            const tick = () => {
              if (!audioRef.current) return;
              analyser.getByteFrequencyData(bins);
              let sum = 0;
              for (let i = 0; i < bins.length; i++) sum += bins[i];
              const avg = sum / bins.length / 255;
              setAudioLevel(Math.min(1, avg * 2.2));
              rafRef.current = requestAnimationFrame(tick);
            };
            rafRef.current = requestAnimationFrame(tick);
          }
        } catch {
          // Fallback synthetic pulse if Web Audio analyser unavailable
          speechIntervalRef.current = window.setInterval(() => {
            setAudioLevel(0.3 + Math.random() * 0.55);
          }, 70);
        }

        audio.onended = () => {
          URL.revokeObjectURL(objectUrl);
          stopSpeaking();
          setCoreState("idle");
        };
        audio.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          stopSpeaking();
          speakWithBrowserFallback(text);
        };

        await audio.play();
      } catch {
        speakWithBrowserFallback(text);
      }
    },
    [speakWithBrowserFallback, status?.elevenLabsConfigured, stopSpeaking]
  );

  // Hydrate memory from localStorage & sync with server
  useEffect(() => {
    let localMem: MemoryState | null = null;
    try {
      const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (raw) {
        localMem = JSON.parse(raw) as MemoryState;
        setMemory(localMem);
      }
    } catch {
      // ignore invalid storage
    }

    fetch("/api/memory")
      .then((r) => r.json())
      .then((serverMem: MemoryState) => {
        if (
          !localMem ||
          (serverMem.facts.length > 0 && localMem.facts.length === 0)
        ) {
          setMemory(serverMem);
          localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(serverMem));
        }
      })
      .catch(() => {});

    fetch("/api/status")
      .then((r) => r.json())
      .then((s: IntegrationStatus) => setStatus(s))
      .catch(() => {});

    // Check Google OAuth redirect result
    const params = new URLSearchParams(window.location.search);
    const oauthState = params.get("oauth");
    const oauthErr = params.get("oauth_error");
    if (oauthState === "connected") {
      setBanner("Google account connected (YouTube + Calendar live).");
      window.history.replaceState({}, "", "/");
    } else if (oauthErr) {
      setBanner(
        oauthErr === "missing_google_env"
          ? "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local / Vercel before connecting Google."
          : `Google OAuth notice: ${oauthErr}`
      );
      window.history.replaceState({}, "", "/");
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memory));
    } catch {
      // ignore quota errors
    }
  }, [memory]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const handleSubmitCommand = useCallback(
    async (text: string, source: "voice" | "wake" | "text") => {
      stopSpeaking();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text,
        source,
        timestamp: new Date().toISOString(),
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setCoreState("thinking");

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextHistory.slice(-10).map((m) => ({
              role: m.role,
              text: m.text,
            })),
            memory,
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          mode?: "gemini" | "demo";
          memory?: MemoryState;
          toolResults?: ToolResultPayload[];
          notice?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || "Failed to contact Ultron brain.");
        }

        if (data.memory) {
          setMemory(data.memory);
        }
        if (data.notice) {
          setBanner(data.notice);
        }

        const replyText = data.reply || "Ready.";
        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          text: replyText,
          mode: data.mode,
          toolResults: data.toolResults,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (autoSpeak) {
          await speakText(replyText);
        } else {
          setCoreState("idle");
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Ultron encountered an error.";
        setCoreState("error");
        setBanner(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: msg,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    },
    [autoSpeak, memory, messages, speakText, stopSpeaking]
  );

  const handleRunQuickTool = useCallback(
    async (tool: string, args?: Record<string, unknown>, label?: string) => {
      stopSpeaking();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text: label || tool,
        source: "action",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setCoreState("thinking");

      try {
        const res = await fetch("/api/tools/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tool, args, memory }),
        });

        const data = (await res.json()) as {
          payload?: ToolResultPayload;
          memory?: MemoryState;
          error?: string;
        };

        if (!res.ok || !data.payload) {
          throw new Error(data.error || "Tool failed.");
        }

        if (data.memory) setMemory(data.memory);
        const summary = summarizeToolPayload(data.payload);

        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: summary,
            toolResults: [data.payload!],
            timestamp: new Date().toISOString(),
          },
        ]);

        if (autoSpeak) {
          await speakText(summary);
        } else {
          setCoreState("idle");
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Tool execution failed.";
        setCoreState("error");
        setBanner(msg);
      }
    },
    [autoSpeak, memory, speakText, stopSpeaking]
  );

  const handleToggleMemory = async (enabled: boolean) => {
    const res = await fetch("/api/memory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, memory }),
    });
    if (res.ok) {
      const next = (await res.json()) as MemoryState;
      setMemory(next);
    }
  };

  const handleAddMemoryFact = async (input: {
    key: string;
    value: string;
    category: MemoryCategory;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, memory }),
    });
    const data = (await res.json()) as {
      state?: MemoryState;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || "Rejected." };
    }
    if (data.state) setMemory(data.state);
    return { ok: true };
  };

  const handleDeleteMemoryFact = async (id: string) => {
    const res = await fetch("/api/memory", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idOrKey: id, memory }),
    });
    const data = (await res.json()) as { state?: MemoryState };
    if (data.state) setMemory(data.state);
  };

  const handleDisconnectGoogle = async () => {
    await fetch("/api/auth/google/logout", { method: "POST" });
    const nextStatus = await fetch("/api/status").then((r) => r.json());
    setStatus(nextStatus as IntegrationStatus);
    setBanner("Disconnected Google account.");
  };

  return (
    <div className="hud-grid relative min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 pb-6 pt-4 sm:px-6">
        {/* Top HUD Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-red-950/80 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-600/60 bg-red-950/60 shadow-[0_0_20px_rgba(239,35,60,0.35)]">
              <span className="h-3 w-3 rounded-full bg-red-500 shadow-[0_0_10px_#ff2a4b]" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-[0.22em] text-white sm:text-base">
                ULTRON AI
              </h1>
              <p className="font-mono text-[10px] uppercase tracking-wider text-ultron-muted">
                Voice · Gemini Brain · YouTube · Calendar · Stocks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Memory Quick Badge */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] transition ${
                memory.enabled
                  ? "border-red-700/60 bg-red-950/50 text-red-200"
                  : "border-red-950 bg-[#12060a] text-ultron-muted"
              }`}
            >
              <Brain className="h-3 w-3 text-red-400" />
              <span>
                MEM {memory.enabled ? `ON (${memory.facts.length})` : "OFF"}
              </span>
            </button>

            {/* Mode Badge */}
            <span
              className={`hidden rounded-full border px-2.5 py-1 font-mono text-[10px] sm:inline-flex ${
                status?.geminiConfigured
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-300"
              }`}
            >
              {status?.geminiConfigured ? "GEMINI LIVE" : "DEMO FALLBACK"}
            </span>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                className="rounded-xl border border-red-950/80 bg-[#12060a] p-2 text-ultron-muted hover:border-red-800 hover:text-red-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open Ultron settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-800/70 bg-[#17070c] px-3 py-2 text-xs font-medium text-red-100 transition hover:border-red-500 hover:bg-red-950/60"
            >
              <Settings className="h-4 w-4 text-red-400" />
              <span className="hidden sm:inline">Control Deck</span>
            </button>
          </div>
        </header>

        {/* Notice / Diagnostic Banner */}
        {banner && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
              <span>{banner}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="font-mono text-[10px] uppercase text-amber-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Center Ultron Core */}
        <section className="my-2">
          <UltronCore
            state={coreState}
            audioLevel={audioLevel}
            wakeActive={wakeEnabled}
            onTapCore={() => setPushToTalkSignal((n) => n + 1)}
          />
        </section>

        {/* Quick Actions */}
        <section className="mb-4">
          <QuickActions
            disabled={coreState === "thinking"}
            onRunTool={(t, a, l) => void handleRunQuickTool(t, a, l)}
          />
        </section>

        {/* Conversation Feed */}
        <main className="mb-4 flex-1 space-y-3 overflow-y-auto pr-1">
          <ChatFeed
            messages={messages}
            onReplayVoice={(txt) => void speakText(txt)}
          />
          <div ref={feedEndRef} />
        </main>

        {/* Bottom Voice + Text Command Console */}
        <footer className="sticky bottom-0 rounded-2xl border border-red-900/60 bg-[#0d0407]/95 p-3 shadow-[0_-10px_40px_rgba(0,0,0,0.65)] backdrop-blur-md">
          <VoiceControls
            coreState={coreState}
            wakeEnabled={wakeEnabled}
            onToggleWake={() => setWakeEnabled((v) => !v)}
            autoSpeak={autoSpeak}
            onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
            onStopSpeaking={stopSpeaking}
            onListeningChange={(listening) =>
              setCoreState((prev) =>
                listening ? "listening" : prev === "listening" ? "idle" : prev
              )
            }
            onSubmitCommand={handleSubmitCommand}
            pushToTalkSignal={pushToTalkSignal}
          />
          <div className="mt-2.5 flex items-center justify-center gap-3 text-[11px] text-ultron-muted">
            <Link href="/privacy" className="hover:text-red-200">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-red-200">
              Terms of Service
            </Link>
          </div>
        </footer>
      </div>

      {/* Control Deck / Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        memory={memory}
        onToggleMemory={handleToggleMemory}
        onAddMemoryFact={handleAddMemoryFact}
        onDeleteMemoryFact={handleDeleteMemoryFact}
        status={status}
        onDisconnectGoogle={handleDisconnectGoogle}
      />
    </div>
  );
}
