"use client";

import { useEffect, useRef, useState } from "react";

const MARKETS = [
  { name: "S&P 500", symbol: "OANDA:SPX500USD", futures: "CME_MINI-ES1%21" },
  { name: "다우존스", symbol: "OANDA:US30USD", futures: "CBOT_MINI-YM1%21" },
  { name: "닛케이 225", symbol: "OANDA:JP225USD", futures: "CME-NIY1%21" },
];

export default function AfterHoursReference() {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = container.current;
    if (!host) return;

    const chart = document.createElement("div");
    chart.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js";
    script.async = true;
    script.text = JSON.stringify({
      symbols: MARKETS.map(({ name, symbol }) => [name, `${symbol}|1D`]),
      dateRanges: ["1d|5", "5d|15"],
      chartType: "line",
      hideSymbolLogo: true,
      width: "100%",
      height: "100%",
      autosize: true,
      locale: "kr",
      timeHoursFormat: "24-hours",
      colorTheme: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    });
    script.onerror = () => setFailed(true);
    host.replaceChildren(chart, script);
    return () => host.replaceChildren();
  }, []);

  return (
    <div className="after-hours-reference" role="region" aria-label="장외 참고 시세">
      <div className="after-hours-heading">
        <strong>장외 참고 시세</strong>
        <span>OANDA 지수 CFD</span>
      </div>
      <div ref={container} className="tradingview-widget-container after-hours-widget" hidden={failed} />
      {failed && <p role="status">차트를 불러올 수 없습니다. 아래 링크에서 선물 시세를 확인할 수 있습니다.</p>}
      <div className="after-hours-links">
        {MARKETS.map(({ name, futures }) => (
          <a key={futures} href={`https://www.tradingview.com/symbols/${futures}/`} target="_blank" rel="noopener noreferrer">
            {name} 선물
          </a>
        ))}
        <a className="tradingview-widget-copyright" href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
          TradingView
        </a>
      </div>
    </div>
  );
}
