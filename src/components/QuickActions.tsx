"use client";

import React from "react";
import {
  Calendar,
  Lightbulb,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Video,
} from "lucide-react";

interface QuickActionsProps {
  disabled: boolean;
  onRunTool: (tool: string, args?: Record<string, unknown>, label?: string) => void;
}

const ACTIONS: Array<{
  label: string;
  tool: string;
  args?: Record<string, unknown>;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    label: "Daily Briefing",
    tool: "get_daily_briefing",
    icon: Sparkles,
  },
  {
    label: "YouTube Stats",
    tool: "get_youtube_channel_stats",
    icon: Video,
  },
  {
    label: "Latest Comments",
    tool: "get_latest_youtube_comments",
    args: { maxResults: 5 },
    icon: MessageSquare,
  },
  {
    label: "Upload Ideas",
    tool: "generate_youtube_upload_ideas",
    icon: Lightbulb,
  },
  {
    label: "Meetings",
    tool: "list_calendar_meetings",
    args: { daysAhead: 7 },
    icon: Calendar,
  },
  {
    label: "NVDA Quote",
    tool: "get_stock_quote",
    args: { symbol: "NVDA" },
    icon: TrendingUp,
  },
  {
    label: "RELIANCE.NS",
    tool: "get_stock_quote",
    args: { symbol: "RELIANCE.NS" },
    icon: TrendingUp,
  },
];

export function QuickActions({ disabled, onRunTool }: QuickActionsProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <button
            key={action.label}
            type="button"
            disabled={disabled}
            onClick={() => onRunTool(action.tool, action.args, action.label)}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-900/60 bg-[#17070c]/85 px-3 py-1.5 text-xs font-medium text-red-100/90 transition hover:border-red-500/70 hover:bg-red-950/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon className="h-3.5 w-3.5 text-red-400" />
            <span>{action.label}</span>
          </button>
        );
      })}
    </div>
  );
}
