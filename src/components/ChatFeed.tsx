"use client";

import React from "react";
import {
  Brain,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Video,
  Volume2,
} from "lucide-react";
import type { ChatMessage, ToolResultPayload } from "@/lib/types";

interface ChatFeedProps {
  messages: ChatMessage[];
  onReplayVoice: (text: string) => void;
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

function formatDateTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DemoOrLivePill({ demo }: { demo: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
        demo
          ? "border border-amber-500/40 bg-amber-500/15 text-amber-300"
          : "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
      }`}
    >
      {demo ? "Demo Preview" : "Live"}
    </span>
  );
}

function ToolCard({ payload }: { payload: ToolResultPayload }) {
  switch (payload.kind) {
    case "youtube_stats":
      return (
        <div className="rounded-xl border border-red-900/60 bg-[#12060a]/95 p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-red-500" />
              <span className="text-xs font-semibold text-white">
                {payload.channelTitle}
              </span>
              {payload.handle && (
                <span className="text-xs text-ultron-muted">
                  {payload.handle}
                </span>
              )}
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-red-950/80 bg-[#1b0910] p-2.5 text-center">
              <div className="font-mono text-sm font-bold text-white">
                {formatNumber(payload.subscribers)}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-ultron-muted">
                Subscribers
              </div>
            </div>
            <div className="rounded-lg border border-red-950/80 bg-[#1b0910] p-2.5 text-center">
              <div className="font-mono text-sm font-bold text-white">
                {formatNumber(payload.totalViews)}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-ultron-muted">
                Total Views
              </div>
            </div>
            <div className="rounded-lg border border-red-950/80 bg-[#1b0910] p-2.5 text-center">
              <div className="font-mono text-sm font-bold text-white">
                {formatNumber(payload.videoCount)}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-ultron-muted">
                Videos
              </div>
            </div>
          </div>

          {payload.recentVideos.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-ultron-muted">
                Recent Uploads
              </div>
              {payload.recentVideos.slice(0, 3).map((vid) => (
                <div
                  key={vid.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#19080e] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate text-red-100">{vid.title}</span>
                  <span className="shrink-0 font-mono text-[11px] text-ultron-muted">
                    {formatNumber(vid.views)} views
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case "youtube_comments":
      return (
        <div className="rounded-xl border border-red-900/60 bg-[#12060a]/95 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-red-400" />
              <span className="text-xs font-semibold text-white">
                Latest YouTube Comments
              </span>
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>
          {payload.comments.length === 0 ? (
            <p className="text-xs text-ultron-muted">No recent comments found.</p>
          ) : (
            <div className="space-y-2">
              {payload.comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-red-950/70 bg-[#19080e] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-red-200">
                      {c.author}
                    </span>
                    <span className="font-mono text-[10px] text-ultron-muted">
                      ♥ {c.likes} · {formatDateTime(c.publishedAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-red-50/90">{c.text}</p>
                  <div className="mt-1 truncate text-[10px] text-ultron-muted">
                    On: {c.videoTitle}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case "youtube_ideas":
      return (
        <div className="rounded-xl border border-red-900/60 bg-[#12060a]/95 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-orange-400" />
              <span className="text-xs font-semibold text-white">
                Upload Ideas · {payload.niche}
              </span>
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>
          <div className="space-y-2">
            {payload.ideas.map((idea, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-red-950/70 bg-[#19080e] p-2.5 text-xs"
              >
                <div className="font-semibold text-white">
                  {idx + 1}. {idea.title}
                </div>
                <div className="mt-1 text-red-200/90">
                  <span className="font-mono text-[10px] text-red-400">
                    HOOK:{" "}
                  </span>
                  {idea.hook}
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-ultron-muted">
                  <span>Format: {idea.format}</span>
                  <span>·</span>
                  <span>{idea.whyNow}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "calendar_events":
      return (
        <div className="rounded-xl border border-red-900/60 bg-[#12060a]/95 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-red-400" />
              <span className="text-xs font-semibold text-white">
                Google Calendar · {payload.rangeLabel}
              </span>
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>
          {payload.events.length === 0 ? (
            <p className="text-xs text-ultron-muted">
              No upcoming events in this window.
            </p>
          ) : (
            <div className="space-y-2">
              {payload.events.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-red-950/70 bg-[#19080e] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {evt.summary}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-red-300/90">
                      {formatDateTime(evt.start)}
                    </div>
                    {evt.location && (
                      <div className="mt-0.5 text-[11px] text-ultron-muted">
                        {evt.location}
                      </div>
                    )}
                  </div>
                  {evt.meetLink && (
                    <a
                      href={evt.meetLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-700/60 bg-red-950/50 px-2 py-1 text-[10px] font-medium text-red-200 hover:bg-red-900/60"
                    >
                      <span>Join</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case "calendar_created":
      return (
        <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/20 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold text-white">
                Meeting Scheduled: {payload.event.summary}
              </span>
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>
          <div className="mt-1.5 font-mono text-xs text-emerald-200">
            {formatDateTime(payload.event.start)} →{" "}
            {formatDateTime(payload.event.end)}
          </div>
          {payload.event.location && (
            <div className="mt-1 text-xs text-ultron-muted">
              Location: {payload.event.location}
            </div>
          )}
        </div>
      );

    case "stock_quote": {
      const up = payload.change >= 0;
      return (
        <div className="rounded-xl border border-red-900/60 bg-[#12060a]/95 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-white">
                  {payload.symbol}
                </span>
                <DemoOrLivePill demo={payload.demo} />
              </div>
              <div className="text-xs text-ultron-muted">{payload.name}</div>
            </div>
            <div className="text-right">
              <div className="font-mono text-base font-bold text-white">
                {payload.price.toLocaleString()} {payload.currency}
              </div>
              <div
                className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                  up ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {up ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                <span>
                  {up ? "+" : ""}
                  {payload.change.toFixed(2)} ({up ? "+" : ""}
                  {payload.changePercent.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-red-100/90">
            {payload.analysis}
          </p>

          {(payload.dayLow !== undefined ||
            payload.fiftyTwoWeekLow !== undefined) && (
            <div className="mt-2.5 flex flex-wrap gap-3 font-mono text-[11px] text-ultron-muted">
              {payload.dayLow !== undefined && payload.dayHigh !== undefined && (
                <span>
                  Day: {payload.dayLow.toFixed(2)} – {payload.dayHigh.toFixed(2)}
                </span>
              )}
              {payload.fiftyTwoWeekLow !== undefined &&
                payload.fiftyTwoWeekHigh !== undefined && (
                  <span>
                    52W: {payload.fiftyTwoWeekLow.toFixed(2)} –{" "}
                    {payload.fiftyTwoWeekHigh.toFixed(2)}
                  </span>
                )}
            </div>
          )}

          <div className="mt-2 border-t border-red-950/80 pt-2 text-[10px] text-ultron-muted">
            {payload.disclaimer}
          </div>
        </div>
      );
    }

    case "memory_updated":
      return (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-700/50 bg-red-950/30 px-3.5 py-2.5 text-xs">
          <Brain className="h-4 w-4 shrink-0 text-red-400" />
          <div className="flex-1 text-red-100">{payload.message}</div>
          <span className="shrink-0 font-mono text-[10px] text-ultron-muted">
            {payload.factsCount} facts
          </span>
        </div>
      );

    case "daily_briefing":
      return (
        <div className="space-y-2.5 rounded-xl border border-red-700/60 bg-[#14060b] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-red-400" />
              <span className="text-xs font-semibold text-white">
                Daily Operational Briefing
              </span>
            </div>
            <DemoOrLivePill demo={payload.demo} />
          </div>
          <p className="text-xs text-red-100/90">{payload.greeting}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-red-950/70 bg-[#1a080f] p-2.5">
              <div className="mb-1 font-mono text-[10px] uppercase text-red-400">
                Meetings ({payload.meetings.length})
              </div>
              {payload.meetings.length === 0 ? (
                <div className="text-xs text-ultron-muted">Clear schedule</div>
              ) : (
                payload.meetings.slice(0, 3).map((m) => (
                  <div key={m.id} className="truncate text-xs text-red-100">
                    • {m.summary} ({formatDateTime(m.start)})
                  </div>
                ))
              )}
            </div>
            <div className="rounded-lg border border-red-950/70 bg-[#1a080f] p-2.5">
              <div className="mb-1 font-mono text-[10px] uppercase text-red-400">
                Watchlist ({payload.stocks.length})
              </div>
              {payload.stocks.map((s) => (
                <div
                  key={s.symbol}
                  className="flex justify-between font-mono text-xs text-red-100"
                >
                  <span>{s.symbol}</span>
                  <span>
                    {s.price} {s.currency} ({s.changePercent >= 0 ? "+" : ""}
                    {s.changePercent}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
          {payload.youtube && (
            <div className="rounded-lg border border-red-950/70 bg-[#1a080f] px-2.5 py-2 text-xs text-red-100">
              YouTube ({payload.youtube.channelTitle}):{" "}
              <span className="font-mono font-semibold">
                {formatNumber(payload.youtube.subscribers)} subs
              </span>{" "}
              ·{" "}
              <span className="font-mono">
                {formatNumber(payload.youtube.totalViews)} views
              </span>
            </div>
          )}
        </div>
      );
  }
}

export function ChatFeed({ messages, onReplayVoice }: ChatFeedProps) {
  if (messages.length === 0) {
    return (
      <div className="rounded-2xl border border-red-950/80 bg-[#0e0408]/80 p-6 text-center">
        <p className="text-sm font-medium text-red-100">
          Ultron Neural Link Ready
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ultron-muted">
          Tap <span className="text-red-300">Push to Talk</span>, enable{" "}
          <span className="text-red-300">&ldquo;Hey Ultron&rdquo;</span> wake
          mode, or try a quick command like{" "}
          <span className="font-mono text-red-200">Daily Briefing</span> or{" "}
          <span className="font-mono text-red-200">
            &ldquo;My name is Kunal and my niche is AI tech&rdquo;
          </span>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((msg) => {
        const isUser = msg.role === "user";
        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[85%] ${
                isUser
                  ? "border-red-700/60 bg-gradient-to-br from-red-950/80 to-[#240810] text-white"
                  : "border-red-900/50 bg-[#12050a]/95 text-red-50"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-wider text-red-400">
                  {isUser
                    ? `You${msg.source ? ` · ${msg.source}` : ""}`
                    : `Ultron${msg.mode ? ` · ${msg.mode}` : ""}`}
                </span>
                {!isUser && (
                  <button
                    type="button"
                    onClick={() => onReplayVoice(msg.text)}
                    aria-label="Speak response"
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-ultron-muted transition hover:bg-red-950/70 hover:text-red-200"
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>Speak</span>
                  </button>
                )}
              </div>

              <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

              {msg.toolResults && msg.toolResults.length > 0 && (
                <div className="mt-3 space-y-2.5">
                  {msg.toolResults.map((toolPayload, idx) => (
                    <ToolCard key={idx} payload={toolPayload} />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
