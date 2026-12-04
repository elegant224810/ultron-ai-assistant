"use client";

import React from "react";
import type { CoreState } from "@/lib/types";

interface UltronCoreProps {
  state: CoreState;
  audioLevel: number;
  wakeActive: boolean;
  onTapCore: () => void;
}

const STATE_LABELS: Record<CoreState, { title: string; subtitle: string }> = {
  idle: {
    title: "STANDBY",
    subtitle: 'Say "Hey Ultron" or tap core',
  },
  listening: {
    title: "LISTENING",
    subtitle: "Voice channel open — speak now",
  },
  thinking: {
    title: "PROCESSING",
    subtitle: "Routing neural brain & tools...",
  },
  speaking: {
    title: "SPEAKING",
    subtitle: "Audio core active",
  },
  error: {
    title: "ALERT",
    subtitle: "Check notice below or retry",
  },
};

export function UltronCore({
  state,
  audioLevel,
  wakeActive,
  onTapCore,
}: UltronCoreProps) {
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const isSpeaking = state === "speaking";
  const isListening = state === "listening";
  const isThinking = state === "thinking";

  const dynamicScale = isSpeaking
    ? 1 + clampedLevel * 0.24
    : isListening
      ? 1.07
      : isThinking
        ? 1.04
        : 1;

  const glowIntensity = isSpeaking
    ? 0.45 + clampedLevel * 0.5
    : isListening
      ? 0.65
      : isThinking
        ? 0.55
        : 0.3;

  const label = STATE_LABELS[state];

  return (
    <div className="relative flex flex-col items-center justify-center py-4 select-none">
      {/* Ambient outer halo */}
      <div
        className="pointer-events-none absolute h-64 w-64 rounded-full blur-3xl transition-all duration-150 sm:h-72 sm:w-72"
        style={{
          background:
            state === "listening"
              ? "radial-gradient(circle, rgba(255,107,74,0.48), rgba(239,35,60,0.12), transparent 70%)"
              : "radial-gradient(circle, rgba(255,42,75,0.52), rgba(180,12,35,0.14), transparent 70%)",
          opacity: glowIntensity,
          transform: `scale(${dynamicScale})`,
        }}
      />

      {/* Interactive Core Button */}
      <button
        type="button"
        onClick={onTapCore}
        aria-label={
          isListening ? "Stop listening" : "Activate Ultron push-to-talk"
        }
        className="group relative flex h-44 w-44 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/80 sm:h-52 sm:w-52"
      >
        {/* Expanding pulse ripples while speaking or listening */}
        {(isSpeaking || isListening) && (
          <>
            <span
              className="animate-ultron-ripple pointer-events-none absolute inset-2 rounded-full border border-red-500/60"
              style={{
                animationDuration: isSpeaking ? "1.1s" : "1.8s",
              }}
            />
            <span
              className="animate-ultron-ripple pointer-events-none absolute inset-4 rounded-full border border-orange-400/50"
              style={{
                animationDelay: "0.45s",
                animationDuration: isSpeaking ? "1.1s" : "1.8s",
              }}
            />
          </>
        )}

        {/* Outer rotating tactical SVG ring */}
        <svg
          viewBox="0 0 220 220"
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            isThinking
              ? "animate-[spin_3.5s_linear_infinite]"
              : "animate-spin-slow"
          }`}
        >
          <circle
            cx="110"
            cy="110"
            r="102"
            fill="none"
            stroke="rgba(239, 35, 60, 0.28)"
            strokeWidth="1.5"
            strokeDasharray="16 10 4 10"
          />
          <circle
            cx="110"
            cy="110"
            r="92"
            fill="none"
            stroke="rgba(255, 107, 74, 0.42)"
            strokeWidth="2"
            strokeDasharray="48 26 12 26"
          />
        </svg>

        {/* Inner counter-rotating ring */}
        <svg
          viewBox="0 0 220 220"
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            isThinking
              ? "animate-[spin_2.4s_linear_infinite_reverse]"
              : "animate-spin-reverse"
          }`}
        >
          <circle
            cx="110"
            cy="110"
            r="76"
            fill="none"
            stroke={
              isListening
                ? "rgba(255, 130, 86, 0.78)"
                : "rgba(255, 42, 75, 0.55)"
            }
            strokeWidth="2.5"
            strokeDasharray="32 14 8 14"
          />
        </svg>

        {/* Core Reactor Orb */}
        <div
          className={`relative flex h-28 w-28 items-center justify-center rounded-full border border-red-500/60 bg-[#140409] shadow-[0_0_40px_rgba(239,35,60,0.45)] transition-transform duration-100 sm:h-32 sm:w-32 ${
            state === "idle" ? "animate-ultron-breathe" : ""
          }`}
          style={{
            transform: `scale(${dynamicScale})`,
            boxShadow: isSpeaking
              ? `0 0 ${32 + clampedLevel * 46}px rgba(255, 42, 75, ${
                  0.55 + clampedLevel * 0.4
                }), inset 0 0 28px rgba(255, 107, 74, ${0.4 + clampedLevel * 0.5})`
              : undefined,
          }}
        >
          {/* Inner glowing plasma iris */}
          <div
            className="h-16 w-16 rounded-full transition-all duration-100 sm:h-20 sm:w-20"
            style={{
              background:
                state === "listening"
                  ? "radial-gradient(circle, #ffe4dc 0%, #ff6b4a 45%, #ef233c 80%, #2a040c 100%)"
                  : "radial-gradient(circle, #ffd5dc 0%, #ff2a4b 42%, #9e0b22 82%, #190308 100%)",
              transform: isSpeaking
                ? `scale(${0.92 + clampedLevel * 0.26})`
                : "scale(1)",
            }}
          />

          {/* Neural eye slit / core center */}
          <div className="pointer-events-none absolute h-3.5 w-10 rounded-full bg-white/85 blur-[1px] transition-all duration-150 group-hover:w-12" />
        </div>
      </button>

      {/* State Readout */}
      <div className="mt-3 flex flex-col items-center text-center">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isListening
                ? "animate-ping bg-orange-400"
                : isSpeaking
                  ? "animate-pulse bg-red-400"
                  : isThinking
                    ? "animate-pulse bg-amber-400"
                    : "bg-red-500/80"
            }`}
          />
          <span className="font-mono text-xs font-semibold tracking-[0.26em] text-red-400">
            ULTRON // {label.title}
          </span>
          {wakeActive && (
            <span className="rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-mono text-[10px] text-red-200">
              WAKE ON
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-ultron-muted">{label.subtitle}</p>
      </div>
    </div>
  );
}
