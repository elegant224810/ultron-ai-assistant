import { getDailyBriefing } from "./briefing";
import { createCalendarMeeting, listCalendarMeetings } from "./calendar";
import {
  toolDeleteMemoryFact,
  toolListMemoryFacts,
  toolSaveMemoryFact,
} from "./memory";
import { getStockQuote } from "./stocks";
import {
  generateYouTubeUploadIdeas,
  getLatestYouTubeComments,
  getYouTubeChannelStats,
} from "./youtube";
import type { MemoryCategory, MemoryState, ToolResultPayload } from "../types";

export interface ToolExecutionContext {
  accessToken?: string;
  memory: MemoryState;
}

export interface GeminiFunctionDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<
      string,
      {
        type: "STRING" | "NUMBER" | "ARRAY";
        description: string;
        enum?: string[];
        items?: { type: "STRING" };
      }
    >;
    required?: string[];
  };
}

export const ULTRON_TOOL_DECLARATIONS: GeminiFunctionDeclaration[] = [
  {
    name: "get_youtube_channel_stats",
    description:
      "Fetch the user's YouTube channel statistics (subscribers, total views, video count, recent uploads).",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_latest_youtube_comments",
    description:
      "Fetch the latest comments on the user's YouTube channel videos.",
    parameters: {
      type: "OBJECT",
      properties: {
        maxResults: {
          type: "NUMBER",
          description: "Maximum number of comments to return (1-15, default 6).",
        },
      },
    },
  },
  {
    name: "generate_youtube_upload_ideas",
    description:
      "Generate fresh YouTube video upload ideas tailored to the user's channel stats and remembered niche.",
    parameters: {
      type: "OBJECT",
      properties: {
        topicHint: {
          type: "STRING",
          description: "Optional topic or theme the user asked to brainstorm around.",
        },
      },
    },
  },
  {
    name: "list_calendar_meetings",
    description:
      "List upcoming meetings and calls from the user's Google Calendar.",
    parameters: {
      type: "OBJECT",
      properties: {
        daysAhead: {
          type: "NUMBER",
          description: "How many days ahead to look (1-30, default 7).",
        },
      },
    },
  },
  {
    name: "create_calendar_meeting",
    description:
      "Create a new meeting or event on the user's Google Calendar.",
    parameters: {
      type: "OBJECT",
      properties: {
        summary: {
          type: "STRING",
          description: "Title/summary of the meeting.",
        },
        startIso: {
          type: "STRING",
          description:
            "Start datetime in ISO 8601 format (with timezone offset, e.g. 2026-12-05T16:00:00+05:30).",
        },
        endIso: {
          type: "STRING",
          description:
            "Optional end datetime in ISO 8601 format. Defaults to 30 minutes after start.",
        },
        description: {
          type: "STRING",
          description: "Optional agenda or notes.",
        },
        location: {
          type: "STRING",
          description: "Optional meeting location or call platform.",
        },
        attendees: {
          type: "ARRAY",
          description: "Optional list of attendee email addresses.",
          items: { type: "STRING" },
        },
      },
      required: ["summary", "startIso"],
    },
  },
  {
    name: "get_stock_quote",
    description:
      "Fetch current stock price, daily change, and short informational analysis (not financial advice).",
    parameters: {
      type: "OBJECT",
      properties: {
        symbol: {
          type: "STRING",
          description:
            "Ticker symbol or company name (e.g. NVDA, AAPL, TSLA, RELIANCE.NS, TCS.NS).",
        },
      },
      required: ["symbol"],
    },
  },
  {
    name: "save_memory_fact",
    description:
      "Save a non-sensitive personal fact about the user (name, niche, preferences, stock watchlist) into long-term memory.",
    parameters: {
      type: "OBJECT",
      properties: {
        key: {
          type: "STRING",
          description: "Short label for the fact (e.g. name, niche, watchlist, tone).",
        },
        value: {
          type: "STRING",
          description: "Value to remember (never store passwords, keys, or secrets).",
        },
        category: {
          type: "STRING",
          description: "Category of the memory fact.",
          enum: ["profile", "niche", "preference", "watchlist", "fact"],
        },
      },
      required: ["key", "value"],
    },
  },
  {
    name: "list_memory_facts",
    description: "List all facts currently stored in long-term memory.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "delete_memory_fact",
    description: "Remove a fact from long-term memory by key or ID.",
    parameters: {
      type: "OBJECT",
      properties: {
        keyOrId: {
          type: "STRING",
          description: "The key name or ID of the fact to remove.",
        },
      },
      required: ["keyOrId"],
    },
  },
  {
    name: "get_daily_briefing",
    description:
      "Compile a daily briefing with upcoming meetings, YouTube channel snapshot, and stock watchlist quotes.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
];

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<{
  payload: ToolResultPayload;
  nextMemory: MemoryState;
}> {
  switch (name) {
    case "get_youtube_channel_stats": {
      const payload = await getYouTubeChannelStats(ctx.accessToken);
      return { payload, nextMemory: ctx.memory };
    }
    case "get_latest_youtube_comments": {
      const payload = await getLatestYouTubeComments(
        ctx.accessToken,
        Number(args.maxResults ?? 6)
      );
      return { payload, nextMemory: ctx.memory };
    }
    case "generate_youtube_upload_ideas": {
      const payload = await generateYouTubeUploadIdeas(
        ctx.accessToken,
        ctx.memory,
        typeof args.topicHint === "string" ? args.topicHint : undefined
      );
      return { payload, nextMemory: ctx.memory };
    }
    case "list_calendar_meetings": {
      const payload = await listCalendarMeetings(
        ctx.accessToken,
        Number(args.daysAhead ?? 7)
      );
      return { payload, nextMemory: ctx.memory };
    }
    case "create_calendar_meeting": {
      const payload = await createCalendarMeeting(ctx.accessToken, {
        summary: String(args.summary ?? ""),
        startIso: String(args.startIso ?? ""),
        endIso: typeof args.endIso === "string" ? args.endIso : undefined,
        description:
          typeof args.description === "string" ? args.description : undefined,
        location: typeof args.location === "string" ? args.location : undefined,
        attendees: Array.isArray(args.attendees)
          ? args.attendees.map(String)
          : undefined,
      });
      return { payload, nextMemory: ctx.memory };
    }
    case "get_stock_quote": {
      const payload = await getStockQuote(String(args.symbol ?? "NVDA"));
      return { payload, nextMemory: ctx.memory };
    }
    case "save_memory_fact": {
      const { nextMemory, result } = await toolSaveMemoryFact(ctx.memory, {
        key: String(args.key ?? ""),
        value: String(args.value ?? ""),
        category:
          typeof args.category === "string"
            ? (args.category as MemoryCategory)
            : "fact",
      });
      return { payload: result, nextMemory };
    }
    case "list_memory_facts": {
      const result = toolListMemoryFacts(ctx.memory);
      return { payload: result, nextMemory: ctx.memory };
    }
    case "delete_memory_fact": {
      const { nextMemory, result } = await toolDeleteMemoryFact(
        ctx.memory,
        String(args.keyOrId ?? "")
      );
      return { payload: result, nextMemory };
    }
    case "get_daily_briefing": {
      const payload = await getDailyBriefing({
        accessToken: ctx.accessToken,
        memory: ctx.memory,
      });
      return { payload, nextMemory: ctx.memory };
    }
    default:
      throw new Error(`Unknown Ultron tool: ${name}`);
  }
}
