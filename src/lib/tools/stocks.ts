import { DEMO_STOCK_SNAPSHOTS } from "../demo-data";
import type { StockQuoteData } from "../types";

const DISCLAIMER = "Informational only — not financial advice.";

const SYMBOL_ALIASES: Record<string, string> = {
  APPLE: "AAPL",
  NVIDIA: "NVDA",
  TESLA: "TSLA",
  GOOGLE: "GOOGL",
  ALPHABET: "GOOGL",
  MICROSOFT: "MSFT",
  AMAZON: "AMZN",
  META: "META",
  NETFLIX: "NFLX",
  RELIANCE: "RELIANCE.NS",
  TCS: "TCS.NS",
  INFY: "INFY.NS",
  INFOSYS: "INFY.NS",
  HDFC: "HDFCBANK.NS",
  HDFCBANK: "HDFCBANK.NS",
  TATAMOTORS: "TATAMOTORS.NS",
  NIFTY: "^NSEI",
  NIFTY50: "^NSEI",
  SENSEX: "^BSESN",
  BITCOIN: "BTC-USD",
  BTC: "BTC-USD",
};

export function normalizeTickerSymbol(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "NVDA";
  if (SYMBOL_ALIASES[cleaned]) return SYMBOL_ALIASES[cleaned];
  if (!/^[A-Z0-9.^=-]{1,15}$/.test(cleaned)) {
    throw new Error(`Invalid stock ticker "${raw}".`);
  }
  return cleaned;
}

function buildShortAnalysis(params: {
  symbol: string;
  price: number;
  changePercent: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
}): string {
  const direction =
    params.changePercent > 0.3
      ? "showing upward intraday momentum"
      : params.changePercent < -0.3
        ? "pulling back modestly on the session"
        : "trading nearly flat on the session";

  let rangeNote = "";
  if (
    typeof params.fiftyTwoWeekHigh === "number" &&
    typeof params.fiftyTwoWeekLow === "number" &&
    params.fiftyTwoWeekHigh > params.fiftyTwoWeekLow
  ) {
    const position =
      ((params.price - params.fiftyTwoWeekLow) /
        (params.fiftyTwoWeekHigh - params.fiftyTwoWeekLow)) *
      100;
    const clamped = Math.max(0, Math.min(100, Math.round(position)));
    rangeNote = ` Positioned at roughly ${clamped}% of its 52-week range.`;
  }

  return `${params.symbol} is ${direction} (${params.changePercent >= 0 ? "+" : ""}${params.changePercent.toFixed(2)}%).${rangeNote}`;
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        shortName?: string;
        longName?: string;
        currency?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        fiftyTwoWeekHigh?: number;
        fiftyTwoWeekLow?: number;
        regularMarketVolume?: number;
        marketState?: string;
      };
    }>;
    error?: { description?: string };
  };
}

export async function getStockQuote(symbolInput: string): Promise<StockQuoteData> {
  const symbol = normalizeTickerSymbol(symbolInput);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1d&range=5d`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; UltronAssistant/1.0)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = (await res.json()) as YahooChartResponse;
    const meta = payload.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error(payload.chart?.error?.description || "Missing quote data");
    }

    const price = Number(meta.regularMarketPrice.toFixed(2));
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? price;
    const change = Number((price - prevClose).toFixed(2));
    const changePercent =
      prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    return {
      kind: "stock_quote",
      demo: false,
      symbol: meta.symbol || symbol,
      name: meta.shortName || meta.longName || symbol,
      currency: meta.currency || "USD",
      price,
      change,
      changePercent,
      dayHigh: meta.regularMarketDayHigh,
      dayLow: meta.regularMarketDayLow,
      fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: meta.fiftyTwoWeekLow,
      volume: meta.regularMarketVolume,
      marketState: meta.marketState,
      analysis: buildShortAnalysis({
        symbol: meta.symbol || symbol,
        price,
        changePercent,
        fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: meta.fiftyTwoWeekLow,
      }),
      disclaimer: DISCLAIMER,
    };
  } catch {
    const fallback = DEMO_STOCK_SNAPSHOTS[symbol];
    if (fallback) {
      return {
        kind: "stock_quote",
        ...fallback,
        disclaimer: DISCLAIMER,
      };
    }

    return {
      kind: "stock_quote",
      demo: true,
      symbol,
      name: `${symbol} (Offline Sample)`,
      currency: symbol.endsWith(".NS") || symbol.endsWith(".BO") ? "INR" : "USD",
      price: 100.0,
      change: 0,
      changePercent: 0,
      marketState: "UNAVAILABLE",
      analysis: `Live quote feed could not be reached for ${symbol} right now. Try NVDA, AAPL, TSLA, RELIANCE.NS, or TCS.NS, or retry with internet access.`,
      disclaimer: DISCLAIMER,
    };
  }
}
