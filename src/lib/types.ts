export type CoreState = "idle" | "listening" | "thinking" | "speaking" | "error";

export type MemoryCategory =
  | "profile"
  | "niche"
  | "preference"
  | "watchlist"
  | "fact";

export interface MemoryFact {
  id: string;
  key: string;
  value: string;
  category: MemoryCategory;
  updatedAt: string;
}

export interface MemoryState {
  enabled: boolean;
  facts: MemoryFact[];
  updatedAt: string;
}

export interface YouTubeVideoSummary {
  id: string;
  title: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
}

export interface YouTubeStatsData {
  kind: "youtube_stats";
  demo: boolean;
  channelTitle: string;
  handle?: string;
  subscribers: number;
  totalViews: number;
  videoCount: number;
  recentVideos: YouTubeVideoSummary[];
}

export interface YouTubeCommentItem {
  id: string;
  author: string;
  text: string;
  videoTitle: string;
  likes: number;
  publishedAt: string;
}

export interface YouTubeCommentsData {
  kind: "youtube_comments";
  demo: boolean;
  comments: YouTubeCommentItem[];
}

export interface YouTubeIdeaItem {
  title: string;
  hook: string;
  format: string;
  whyNow: string;
}

export interface YouTubeIdeasData {
  kind: "youtube_ideas";
  demo: boolean;
  niche: string;
  ideas: YouTubeIdeaItem[];
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  meetLink?: string;
  attendees?: string[];
}

export interface CalendarEventsData {
  kind: "calendar_events";
  demo: boolean;
  rangeLabel: string;
  events: CalendarEventItem[];
}

export interface CalendarCreatedData {
  kind: "calendar_created";
  demo: boolean;
  event: CalendarEventItem;
}

export interface StockQuoteData {
  kind: "stock_quote";
  demo: boolean;
  symbol: string;
  name: string;
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  dayHigh?: number;
  dayLow?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  volume?: number;
  marketState?: string;
  analysis: string;
  disclaimer: string;
}

export interface MemoryUpdatedData {
  kind: "memory_updated";
  action: "saved" | "deleted" | "listed" | "disabled" | "rejected";
  message: string;
  fact?: MemoryFact;
  factsCount: number;
}

export interface DailyBriefingData {
  kind: "daily_briefing";
  demo: boolean;
  generatedAt: string;
  greeting: string;
  meetings: CalendarEventItem[];
  youtube?: YouTubeStatsData;
  stocks: StockQuoteData[];
}

export type ToolResultPayload =
  | YouTubeStatsData
  | YouTubeCommentsData
  | YouTubeIdeasData
  | CalendarEventsData
  | CalendarCreatedData
  | StockQuoteData
  | MemoryUpdatedData
  | DailyBriefingData;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  source?: "voice" | "wake" | "text" | "action";
  mode?: "gemini" | "demo";
  toolResults?: ToolResultPayload[];
}

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  expiry_date: number;
  scope?: string;
  email?: string;
  name?: string;
}

export interface IntegrationStatus {
  geminiConfigured: boolean;
  elevenLabsConfigured: boolean;
  googleOAuthConfigured: boolean;
  googleConnected: boolean;
  googleEmail?: string;
  googleName?: string;
  model: string;
  demoFallbackActive: boolean;
}
