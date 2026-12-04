"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Radio, Send, Square, Volume2, VolumeX } from "lucide-react";
import type { CoreState } from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

interface VoiceControlsProps {
  coreState: CoreState;
  wakeEnabled: boolean;
  onToggleWake: () => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  onStopSpeaking: () => void;
  onListeningChange: (listening: boolean) => void;
  onSubmitCommand: (
    text: string,
    source: "voice" | "wake" | "text"
  ) => Promise<void>;
  pushToTalkSignal: number;
}

function playWakeChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    setTimeout(() => void ctx.close(), 300);
  } catch {
    // Ignore audio context block
  }
}

export function VoiceControls({
  coreState,
  wakeEnabled,
  onToggleWake,
  autoSpeak,
  onToggleAutoSpeak,
  onStopSpeaking,
  onListeningChange,
  onSubmitCommand,
  pushToTalkSignal,
}: VoiceControlsProps) {
  const [inputText, setInputText] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [pttActive, setPttActive] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const [armedAfterWake, setArmedAfterWake] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const pttActiveRef = useRef(false);
  const wakeEnabledRef = useRef(wakeEnabled);
  const armedRef = useRef(false);
  const coreStateRef = useRef(coreState);
  const prevSignalRef = useRef(pushToTalkSignal);

  useEffect(() => {
    wakeEnabledRef.current = wakeEnabled;
  }, [wakeEnabled]);

  useEffect(() => {
    coreStateRef.current = coreState;
  }, [coreState]);

  useEffect(() => {
    const Ctor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    setSpeechSupported(Boolean(Ctor));
  }, []);

  const stopRecognition = useCallback(() => {
    pttActiveRef.current = false;
    armedRef.current = false;
    setPttActive(false);
    setArmedAfterWake(false);
    setInterimText("");
    onListeningChange(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, [onListeningChange]);

  const startRecognition = useCallback(
    (mode: "ptt" | "wake") => {
      const Ctor =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) {
        setSpeechSupported(false);
        setMicWarning(
          "Web Speech API is unavailable in this browser. Use Chrome/Edge/Android WebView or type below."
        );
        return;
      }

      if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        setMicWarning(
          "Microphone access requires HTTPS (deploy on Vercel or use localhost)."
        );
      } else {
        setMicWarning(null);
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      const rec = new Ctor();
      rec.continuous = mode === "wake";
      rec.interimResults = true;
      rec.lang = "en-US";

      if (mode === "ptt") {
        pttActiveRef.current = true;
        setPttActive(true);
        onListeningChange(true);
      }

      rec.onresult = (event) => {
        // Ignore mic input while Ultron is speaking so it doesn't self-trigger
        if (coreStateRef.current === "speaking" && !pttActiveRef.current) {
          return;
        }

        let interim = "";
        let finalChunk = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? "";
          if (res.isFinal) {
            finalChunk += ` ${text}`;
          } else {
            interim += ` ${text}`;
          }
        }

        if (pttActiveRef.current || armedRef.current) {
          setInterimText((finalChunk || interim).trim());
        }

        const finalClean = finalChunk.trim();
        if (!finalClean) return;

        if (pttActiveRef.current) {
          pttActiveRef.current = false;
          setPttActive(false);
          setInterimText("");
          onListeningChange(false);
          try {
            rec.stop();
          } catch {
            // ignore
          }
          void onSubmitCommand(finalClean, "voice");
          return;
        }

        if (armedRef.current) {
          armedRef.current = false;
          setArmedAfterWake(false);
          setInterimText("");
          onListeningChange(false);
          void onSubmitCommand(finalClean, "wake");
          return;
        }

        const wakeRegex = /\b(?:hey|ok|okay|hi)?\s*ultron\b[:,]?\s*(.*)/i;
        const match = finalClean.match(wakeRegex);
        if (match) {
          playWakeChime();
          const remainder = (match[1] ?? "").trim();
          if (remainder.length >= 2) {
            setInterimText("");
            void onSubmitCommand(remainder, "wake");
          } else {
            armedRef.current = true;
            setArmedAfterWake(true);
            setInterimText("Listening after wake phrase...");
            onListeningChange(true);
          }
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setMicWarning(
            "Microphone permission denied. Allow mic access in browser settings and use HTTPS."
          );
          stopRecognition();
        } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
          setMicWarning(`Speech listener notice: ${ev.error}`);
        }
      };

      rec.onend = () => {
        if (pttActiveRef.current) {
          pttActiveRef.current = false;
          setPttActive(false);
          onListeningChange(false);
        }
        // Keep wake listener alive if enabled and not thinking/speaking
        if (wakeEnabledRef.current && !pttActiveRef.current) {
          setTimeout(() => {
            if (
              wakeEnabledRef.current &&
              !pttActiveRef.current &&
              coreStateRef.current !== "speaking"
            ) {
              startRecognition("wake");
            }
          }, 350);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        // Already started or blocked
      }
    },
    [onListeningChange, onSubmitCommand, stopRecognition]
  );

  // Sync wake mode lifecycle (pause cleanly while Ultron is speaking to avoid mic ducking/echo)
  useEffect(() => {
    if (wakeEnabled && coreState !== "speaking" && !pttActiveRef.current) {
      const timer = window.setTimeout(() => {
        if (wakeEnabledRef.current && coreStateRef.current !== "speaking" && !pttActiveRef.current) {
          startRecognition("wake");
        }
      }, 250);
      return () => window.clearTimeout(timer);
    }

    if (!pttActiveRef.current) {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      if (!wakeEnabled) {
        stopRecognition();
      }
    }
    return undefined;
  }, [wakeEnabled, coreState, startRecognition, stopRecognition]);

  const handleTogglePtt = useCallback(() => {
    if (coreState === "speaking") {
      onStopSpeaking();
      return;
    }
    if (pttActiveRef.current) {
      stopRecognition();
      if (wakeEnabledRef.current) {
        setTimeout(() => startRecognition("wake"), 200);
      }
    } else {
      startRecognition("ptt");
    }
  }, [coreState, onStopSpeaking, startRecognition, stopRecognition]);

  useEffect(() => {
    if (pushToTalkSignal !== prevSignalRef.current) {
      prevSignalRef.current = pushToTalkSignal;
      handleTogglePtt();
    }
  }, [pushToTalkSignal, handleTogglePtt]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean || coreState === "thinking") return;
    setInputText("");
    await onSubmitCommand(clean, "text");
  };

  return (
    <div className="space-y-3">
      {/* Live interim voice caption or mic warning */}
      {(interimText || micWarning) && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs ${
            micWarning
              ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
              : "border-red-500/40 bg-red-950/35 text-red-100"
          }`}
        >
          {micWarning || (
            <span className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-ping rounded-full bg-orange-400" />
              <span>{interimText}</span>
            </span>
          )}
        </div>
      )}

      {/* Primary Voice Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!speechSupported || coreState === "thinking"}
            onClick={handleTogglePtt}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
              pttActive || armedAfterWake
                ? "border-orange-400 bg-red-600 text-white shadow-[0_0_24px_rgba(239,35,60,0.6)]"
                : coreState === "speaking"
                  ? "border-red-500/70 bg-red-900/50 text-red-100 hover:bg-red-800/60"
                  : "border-red-800/70 bg-[#1a080d] text-red-100 hover:border-red-500 hover:bg-red-950/60"
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            {coreState === "speaking" ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop Voice</span>
              </>
            ) : pttActive ? (
              <>
                <MicOff className="h-4 w-4 animate-pulse" />
                <span>Listening... (Tap to Stop)</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4 text-red-400" />
                <span>Push to Talk</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!speechSupported}
            onClick={onToggleWake}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
              wakeEnabled
                ? "border-red-500/80 bg-red-500/20 text-red-200 shadow-[0_0_16px_rgba(239,35,60,0.28)]"
                : "border-red-950/80 bg-[#12060a] text-ultron-muted hover:border-red-800/70 hover:text-red-200"
            } disabled:cursor-not-allowed disabled:opacity-45`}
            title='Listen continuously for "Hey Ultron"'
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                wakeEnabled ? "animate-pulse text-red-400" : ""
              }`}
            />
            <span>&ldquo;Hey Ultron&rdquo; {wakeEnabled ? "ON" : "OFF"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleAutoSpeak}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
            autoSpeak
              ? "border-red-800/70 bg-[#1a080d] text-red-200 hover:border-red-500/60"
              : "border-red-950/70 bg-[#12060a] text-ultron-muted hover:text-red-200"
          }`}
          title="Toggle automatic voice replies"
        >
          {autoSpeak ? (
            <>
              <Volume2 className="h-3.5 w-3.5 text-red-400" />
              <span>Voice ON</span>
            </>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5" />
              <span>Muted</span>
            </>
          )}
        </button>
      </div>

      {/* Text Command Input Bar */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder='Ask Ultron anything... ("Daily briefing", "NVDA stock", "Schedule meeting tomorrow 4pm")'
          disabled={coreState === "thinking"}
          className="flex-1 rounded-xl border border-red-900/60 bg-[#110509] px-4 py-3 text-sm text-white placeholder:text-ultron-muted/70 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500/60 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || coreState === "thinking"}
          aria-label="Send command"
          className="inline-flex h-[46px] items-center justify-center rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-4 text-sm font-semibold text-white shadow-[0_0_20px_rgba(239,35,60,0.4)] transition hover:from-red-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
