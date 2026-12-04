import type {
  CalendarEventItem,
  StockQuoteData,
  YouTubeCommentsData,
  YouTubeStatsData,
} from "./types";

export function getDemoYouTubeStats(): YouTubeStatsData {
  const now = Date.now();
  return {
    kind: "youtube_stats",
    demo: true,
    channelTitle: "Ultron Creator Lab (Demo)",
    handle: "@ultroncreator",
    subscribers: 14820,
    totalViews: 492350,
    videoCount: 42,
    recentVideos: [
      {
        id: "demo-vid-1",
        title: "I Built My Own AI Voice Assistant in 8 Steps",
        publishedAt: new Date(now - 2 * 86400_000).toISOString(),
        views: 28410,
        likes: 1940,
        comments: 184,
      },
      {
        id: "demo-vid-2",
        title: "Gemini Tool Calling Explained in 5 Minutes",
        publishedAt: new Date(now - 6 * 86400_000).toISOString(),
        views: 16200,
        likes: 1120,
        comments: 92,
      },
      {
        id: "demo-vid-3",
        title: "Automating Morning Briefings with Google Calendar",
        publishedAt: new Date(now - 11 * 86400_000).toISOString(),
        views: 11850,
        likes: 830,
        comments: 61,
      },
    ],
  };
}

export function getDemoYouTubeComments(): YouTubeCommentsData {
  const now = Date.now();
  return {
    kind: "youtube_comments",
    demo: true,
    comments: [
      {
        id: "demo-c-1",
        author: "Aarav Tech",
        text: "Can you share how you handled the wake phrase on mobile browsers?",
        videoTitle: "I Built My Own AI Voice Assistant in 8 Steps",
        likes: 42,
        publishedAt: new Date(now - 3 * 3600_000).toISOString(),
      },
      {
        id: "demo-c-2",
        author: "Neha Builds",
        text: "ElevenLabs voice sounded clean! Which Voice ID works best for a deep Jarvis/Ultron tone?",
        videoTitle: "I Built My Own AI Voice Assistant in 8 Steps",
        likes: 27,
        publishedAt: new Date(now - 9 * 3600_000).toISOString(),
      },
      {
        id: "demo-c-3",
        author: "DevWithRohan",
        text: "Next video idea: show how to connect stock alerts + Telegram notifications.",
        videoTitle: "Gemini Tool Calling Explained in 5 Minutes",
        likes: 19,
        publishedAt: new Date(now - 26 * 3600_000).toISOString(),
      },
    ],
  };
}

export function getDemoCalendarEvents(): CalendarEventItem[] {
  const base = new Date();
  const todayAt = (hour: number, minute: number, addDays = 0) => {
    const d = new Date(base);
    d.setDate(d.getDate() + addDays);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: "demo-evt-1",
      summary: "Creator Script Review & Thumbnail Sync",
      start: todayAt(15, 0, 0),
      end: todayAt(15, 45, 0),
      location: "Google Meet",
      attendees: ["editor@example.com"],
    },
    {
      id: "demo-evt-2",
      summary: "Sponsor Discovery Call — AI Dev Tools",
      start: todayAt(18, 0, 0),
      end: todayAt(18, 30, 0),
      location: "Video Call",
      attendees: ["partners@example.com"],
    },
    {
      id: "demo-evt-3",
      summary: "Weekly Analytics & Content Planning",
      start: todayAt(11, 0, 1),
      end: todayAt(12, 0, 1),
      location: "Desk / Studio",
    },
  ];
}

export const DEMO_STOCK_SNAPSHOTS: Record<string, Omit<StockQuoteData, "kind" | "disclaimer">> = {
  NVDA: {
    demo: true,
    symbol: "NVDA",
    name: "NVIDIA Corporation",
    currency: "USD",
    price: 138.45,
    change: 2.85,
    changePercent: 2.1,
    dayHigh: 139.9,
    dayLow: 135.2,
    fiftyTwoWeekHigh: 153.13,
    fiftyTwoWeekLow: 75.6,
    volume: 194500000,
    marketState: "SAMPLE",
    analysis:
      "Sample fallback quote: trading in the upper portion of its 52-week range with positive intraday momentum.",
  },
  AAPL: {
    demo: true,
    symbol: "AAPL",
    name: "Apple Inc.",
    currency: "USD",
    price: 229.6,
    change: -0.84,
    changePercent: -0.36,
    dayHigh: 231.2,
    dayLow: 228.4,
    fiftyTwoWeekHigh: 260.1,
    fiftyTwoWeekLow: 164.08,
    volume: 41200000,
    marketState: "SAMPLE",
    analysis:
      "Sample fallback quote: consolidating slightly below recent highs with moderate intraday range.",
  },
  TSLA: {
    demo: true,
    symbol: "TSLA",
    name: "Tesla, Inc.",
    currency: "USD",
    price: 342.15,
    change: 6.4,
    changePercent: 1.91,
    dayHigh: 346.0,
    dayLow: 334.8,
    fiftyTwoWeekHigh: 488.54,
    fiftyTwoWeekLow: 138.8,
    volume: 78400000,
    marketState: "SAMPLE",
    analysis:
      "Sample fallback quote: elevated volatility and above-average upward session movement.",
  },
  "RELIANCE.NS": {
    demo: true,
    symbol: "RELIANCE.NS",
    name: "Reliance Industries Limited",
    currency: "INR",
    price: 1294.5,
    change: 14.2,
    changePercent: 1.11,
    dayHigh: 1301.0,
    dayLow: 1278.5,
    fiftyTwoWeekHigh: 1608.8,
    fiftyTwoWeekLow: 1156.0,
    volume: 8920000,
    marketState: "SAMPLE",
    analysis:
      "Sample fallback quote: steady session gain near mid-range of its 52-week band.",
  },
  "TCS.NS": {
    demo: true,
    symbol: "TCS.NS",
    name: "Tata Consultancy Services Limited",
    currency: "INR",
    price: 4128.0,
    change: 24.5,
    changePercent: 0.6,
    dayHigh: 4149.0,
    dayLow: 4092.0,
    fiftyTwoWeekHigh: 4592.25,
    fiftyTwoWeekLow: 3591.5,
    volume: 1940000,
    marketState: "SAMPLE",
    analysis:
      "Sample fallback quote: mild positive drift with tight intraday volatility.",
  },
};
