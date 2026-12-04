import { listCalendarMeetings } from "./calendar";
import { getStockQuote } from "./stocks";
import { getYouTubeChannelStats } from "./youtube";
import type { DailyBriefingData, MemoryState, StockQuoteData } from "../types";

function extractWatchlist(memory: MemoryState): string[] {
  if (!memory.enabled) return ["NVDA", "AAPL"];

  const watchlistFact = memory.facts.find(
    (f) =>
      f.category === "watchlist" ||
      f.key.toLowerCase().includes("watchlist") ||
      f.key.toLowerCase().includes("stock")
  );
  if (!watchlistFact) return ["NVDA", "AAPL"];

  const tokens = watchlistFact.value
    .split(/[,\s/|]+/)
    .map((t) => t.trim().toUpperCase())
    .filter((t) => /^[A-Z0-9.^=-]{1,15}$/.test(t))
    .slice(0, 3);

  return tokens.length > 0 ? tokens : ["NVDA", "AAPL"];
}

export async function getDailyBriefing(params: {
  accessToken?: string;
  memory: MemoryState;
}): Promise<DailyBriefingData> {
  const tickers = extractWatchlist(params.memory);
  const nameFact = params.memory.enabled
    ? params.memory.facts.find(
        (f) =>
          f.category === "profile" || f.key.toLowerCase().includes("name")
      )
    : undefined;

  const hour = new Date().getHours();
  const timeSalutation =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const greeting = nameFact
    ? `${timeSalutation}, ${nameFact.value}. Here is your Ultron operational briefing.`
    : `${timeSalutation}. Here is your Ultron operational briefing.`;

  const [calendarRes, ytRes, ...stockResults] = await Promise.allSettled([
    listCalendarMeetings(params.accessToken, 2),
    getYouTubeChannelStats(params.accessToken),
    ...tickers.map((t) => getStockQuote(t)),
  ]);

  const meetings =
    calendarRes.status === "fulfilled" ? calendarRes.value.events : [];
  const youtube = ytRes.status === "fulfilled" ? ytRes.value : undefined;
  const stocks: StockQuoteData[] = stockResults
    .filter(
      (r): r is PromiseFulfilledResult<StockQuoteData> => r.status === "fulfilled"
    )
    .map((r) => r.value);

  const demo =
    (calendarRes.status === "fulfilled" ? calendarRes.value.demo : true) &&
    (youtube ? youtube.demo : true);

  return {
    kind: "daily_briefing",
    demo,
    generatedAt: new Date().toISOString(),
    greeting,
    meetings,
    youtube,
    stocks,
  };
}
