import type { IndexFutureSeries } from "./indexSessions";

export const INDEX_BAR_SECONDS = 300;

const CFD_SYMBOLS = [
  { index: "^GSPC", symbol: "US500" },
  { index: "^DJI", symbol: "US30" },
  { index: "^N225", symbol: "JP225" },
] as const;

export async function getIndexCfds(signal: AbortSignal): Promise<IndexFutureSeries[]> {
  // biquote는 서비스 안의 표시를 허용하므로 방문자 브라우저에서 직접 조회합니다.
  const quotes = await Promise.all(CFD_SYMBOLS.map(async ({ index, symbol }) => {
    try {
      const res = await fetch(`https://biquote.io/api/${symbol}/ohlc?interval=5m&limit=288`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      if (!res.ok) return null;
      const payload = await res.json();
      if (!Array.isArray(payload.bars)) return null;

      const byTime = new Map<number, number>();
      for (const row of payload.bars) {
        const time = Date.parse(row?.openTime) / 1000;
        if (Number.isInteger(time) && Number.isFinite(row?.close) && row.close > 0 && row.tickVolume > 0) {
          byTime.set(time, row.close);
        }
      }
      return {
        index,
        symbol,
        name: symbol,
        bars: [...byTime].sort(([a], [b]) => a - b).map(([time, close]) => ({ time, close })),
      };
    } catch {
      return null;
    }
  }));
  return quotes.filter((q): q is NonNullable<typeof q> => q !== null);
}

export interface IndexChartPoint {
  t: number;
  v: number;
  ext: boolean;
}

export function fillIndexGaps(
  cash: IndexChartPoint[],
  bars: IndexFutureSeries["bars"],
): IndexChartPoint[] {
  if (!bars.length) return cash;
  if (!cash.length) {
    return bars.map(({ time, close }) => ({ t: time, v: (close / bars[0].close - 1) * 100, ext: true }));
  }
  const bucket = (t: number) => Math.floor(t / INDEX_BAR_SECONDS);
  const references = new Map(bars.map(({ time, close }) => [bucket(time), close]));
  const cashBuckets = new Set(cash.map(({ t }) => bucket(t)));
  // 같은 5분봉에 현물과 참고 시세가 함께 있으면 그 시각의 가격 차이로 보정합니다.
  const anchors = cash.flatMap(({ t, v }) => {
    const close = references.get(bucket(t));
    return close ? [{ t, ratio: (1 + v / 100) / close }] : [];
  });
  if (!anchors.length) return cash;

  let anchor = 0;
  const overlay = bars.flatMap(({ time, close }) => {
    if (cashBuckets.has(bucket(time))) return [];
    // 장 마감 뒤에는 마지막 겹친 봉, 기간 내 첫 개장 전에는 첫 겹친 봉을 사용합니다.
    while (anchor + 1 < anchors.length && anchors[anchor + 1].t <= time) anchor++;
    return [{ t: time, v: (close * anchors[anchor].ratio - 1) * 100, ext: true }];
  });
  return [...cash, ...overlay].sort((a, b) => a.t - b.t);
}
