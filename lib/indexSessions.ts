import type { Quote, QuoteWindow } from "./quotes";

const INDEX_FUTURES = [
  { index: "^GSPC", symbol: "ES", name: "S&P 500 선물" },
  { index: "^DJI", symbol: "YM", name: "다우존스 선물" },
  { index: "^N225", symbol: "NIY", name: "닛케이 225 선물" },
] as const;

export interface IndexFutureSeries {
  index: string;
  symbol: string;
  name: string;
  bars: { time: number; close: number }[];
}

type IndexReference =
  | { status: "unconfigured" | "unavailable" }
  | { status: "ready"; series: IndexFutureSeries[] };

export interface IndexSession {
  window: QuoteWindow;
  cashQuotes: Quote[];
  reference: IndexReference | null;
}

export async function getIndexFutures(window: QuoteWindow): Promise<IndexReference> {
  const endpoint = process.env.SIGMA_INDEX_FUTURES_URL;
  if (!endpoint) return { status: "unconfigured" };

  try {
    const url = new URL(endpoint);
    url.searchParams.set("from", String(window.from));
    url.searchParams.set("to", String(window.to));
    url.searchParams.set("interval", "5m");
    url.searchParams.set("symbols", INDEX_FUTURES.map(({ symbol }) => symbol).join(","));
    const token = process.env.SIGMA_INDEX_FUTURES_TOKEN;
    const response = await fetch(url, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { status: "unavailable" };

    const data = await response.json();
    const series = INDEX_FUTURES.flatMap((future) => {
      const rows: unknown = data?.series?.[future.symbol];
      if (!Array.isArray(rows)) return [];

      const byTime = new Map<number, number>();
      for (const row of rows) {
        if (
          Number.isInteger(row?.time) && row.time >= window.from && row.time <= window.to &&
          Number.isFinite(row?.close) && row.close > 0
        ) byTime.set(row.time, row.close);
      }
      const bars = [...byTime].sort(([a], [b]) => a - b).map(([time, close]) => ({ time, close }));
      return bars.length > 0 ? [{ ...future, bars }] : [];
    });
    return series.length > 0 ? { status: "ready", series } : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
