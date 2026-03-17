import { useState, useCallback, useRef, useEffect } from "react";
import { computeAllIndicators, synthesizeSignal, type OHLCV, type IndicatorResult, type Signal } from "../lib/indicators";
import { apiRequest } from "../lib/queryClient";
import { PerplexityAttribution } from "../components/PerplexityAttribution";

interface StockAnalysis {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  indicators: IndicatorResult[];
  overallSignal: Signal;
  buyCount: number;
  sellCount: number;
  neutralCount: number;
}

const CATEGORIES = ["Momentum", "Trend", "Volatility", "Volume", "Moving Avg"];

const SIGNAL_COLORS: Record<Signal, string> = {
  "STRONG BUY": "#00e676", "BUY": "#69f0ae", "NEUTRAL": "#ffd740",
  "SELL": "#ff8a80", "STRONG SELL": "#ff1744",
};
const SIGNAL_BG: Record<Signal, string> = {
  "STRONG BUY": "rgba(0,230,118,0.15)", "BUY": "rgba(105,240,174,0.08)",
  "NEUTRAL": "rgba(255,215,64,0.08)", "SELL": "rgba(255,138,128,0.08)",
  "STRONG SELL": "rgba(255,23,68,0.15)",
};

function SignalBadge({ signal, large }: { signal: Signal; large?: boolean }) {
  return (
    <span style={{
      color: SIGNAL_COLORS[signal], background: SIGNAL_BG[signal],
      border: `1px solid ${SIGNAL_COLORS[signal]}40`,
      padding: large ? "2px 8px" : "1px 5px", borderRadius: 2,
      fontSize: large ? 11 : 9, fontWeight: 700, letterSpacing: "0.05em",
      textShadow: `0 0 8px ${SIGNAL_COLORS[signal]}60`, whiteSpace: "nowrap",
    }}>
      {signal}
    </span>
  );
}

function TrendArrow({ trend }: { trend: "up" | "down" | "flat" }) {
  if (trend === "up") return <span style={{ color: "#00e676", fontSize: 10 }}>▲</span>;
  if (trend === "down") return <span style={{ color: "#ff1744", fontSize: 10 }}>▼</span>;
  return <span style={{ color: "#5a6a7a", fontSize: 10 }}>◆</span>;
}

function CategoryTag({ category }: { category: string }) {
  const colors: Record<string, string> = {
    Momentum: "#00e5ff", Trend: "#ff9800", Volatility: "#e040fb",
    Volume: "#448aff", "Moving Avg": "#00e676",
  };
  const c = colors[category] || "#ff9800";
  return (
    <span style={{
      color: c, border: `1px solid ${c}40`, fontSize: 8, padding: "0px 3px",
      borderRadius: 2, letterSpacing: "0.05em", textTransform: "uppercase" as const,
      whiteSpace: "nowrap" as const,
    }}>
      {category}
    </span>
  );
}

export default function Terminal() {
  const [inputValue, setInputValue] = useState("");
  const [analyses, setAnalyses] = useState<StockAnalysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [clock, setClock] = useState(new Date());
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const doAnalysis = useCallback(async (syms: string[]) => {
    setError(null);
    setLoading(true);
    try {
      // Fetch real OHLCV data from backend
      const symbolsParam = syms.join(",");
      const response = await apiRequest("GET", `/api/ohlcv?symbols=${encodeURIComponent(symbolsParam)}`);
      const json = await response.json();

      if (!json.data || Object.keys(json.data).length === 0) {
        throw new Error(json.error || "No data returned");
      }

      const ohlcvMap: Record<string, OHLCV[]> = json.data;
      const results: StockAnalysis[] = [];

      for (const sym of syms) {
        const key = sym.toUpperCase();
        const data = ohlcvMap[key];
        if (!data || data.length < 10) {
          // Skip symbols with insufficient data
          continue;
        }

        const indicators = computeAllIndicators(data);
        const { signal, buyCount, sellCount, neutralCount } = synthesizeSignal(indicators);
        const lastPrice = data[data.length - 1].close;
        const prevPrice = data[data.length - 2]?.close || lastPrice;
        const change = lastPrice - prevPrice;
        const changePct = prevPrice !== 0 ? (change / prevPrice) * 100 : 0;
        results.push({
          symbol: key, price: lastPrice, change, changePct,
          indicators, overallSignal: signal, buyCount, sellCount, neutralCount,
        });
      }

      if (results.length === 0) {
        throw new Error("No valid data returned for any symbol. Check ticker symbols.");
      }

      setAnalyses(results);
      setFetchedAt(json.fetchedAt || new Date().toISOString());
      setDataSource(json.source || "yahoo");

      // Show partial errors if some symbols failed
      if (json.errors && json.errors.length > 0) {
        setError(json.errors.join("; "));
      }
    } catch (err: any) {
      console.error("Analysis error:", err);
      setError(err?.message || "Failed to fetch market data");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRun = useCallback(() => {
    const parsed = inputValue.toUpperCase().split(/[,\s]+/)
      .map(s => s.trim()).filter(s => s.length > 0 && /^[A-Z.]{1,10}$/.test(s)).slice(0, 5);
    if (parsed.length === 0) return;
    doAnalysis(parsed);
  }, [inputValue, doAnalysis]);

  const filteredIndicators = (indicators: IndicatorResult[]) => {
    if (!activeCategory) return indicators;
    return indicators.filter(i => i.category === activeCategory);
  };

  const timeStr = clock.toLocaleTimeString("en-US", { hour12: false });
  const dateStr = clock.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <div style={{
      height: "100dvh", display: "flex", flexDirection: "column",
      background: "#0a0e14", color: "#c8d0d8",
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace", fontSize: 11,
    }}>
      {/* ═══ HEADER — responsive, wraps at narrow widths ═══ */}
      <header style={{
        background: "linear-gradient(180deg, #141a22 0%, #0f1419 100%)",
        borderBottom: "1px solid #2a3a4e",
        padding: "6px 10px",
        display: "flex", flexWrap: "wrap", alignItems: "center",
        gap: "6px 12px", flexShrink: 0,
      }}>
        {/* Title — shrinks on narrow screens */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-label="Logo" style={{ flexShrink: 0 }}>
            <rect x="2" y="2" width="20" height="20" rx="2" stroke="#ff9800" strokeWidth="1.5" />
            <rect x="6" y="8" width="4" height="3" fill="#ff9800" opacity="0.8" />
            <path d="M6 13h4v3H6zM12 8h6v3H12zM12 13h6v3H12z" fill="#ff980060" />
          </svg>
          <span className="bb-glow" style={{
            color: "#ff9800", fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", whiteSpace: "nowrap",
          }}>
            TA TERMINAL
          </span>
          <span style={{ color: "#5a6a7a", fontSize: 9, whiteSpace: "nowrap" }}>50 IND</span>
        </div>

        {/* Input + Button — the core interaction, always visible */}
        <div style={{
          display: "flex", alignItems: "center", gap: 6,
          flex: "1 1 200px", minWidth: 200, maxWidth: 500,
        }}>
          <input
            data-testid="input-symbols"
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleRun(); } }}
            placeholder="GOOGL, NVDA, MSFT..."
            style={{
              background: "#0a0e14", border: "1px solid #2a3a4e", color: "#ff9800",
              padding: "4px 8px", fontSize: 11, fontFamily: "inherit",
              flex: "1 1 100px", minWidth: 0, outline: "none", borderRadius: 2,
            }}
            onFocus={e => { e.target.style.borderColor = "#ff9800"; e.target.style.boxShadow = "0 0 6px #ff980040"; }}
            onBlur={e => { e.target.style.borderColor = "#2a3a4e"; e.target.style.boxShadow = "none"; }}
          />
          <button
            type="button"
            data-testid="button-analyze"
            onClick={handleRun}
            style={{
              background: "#ff9800", color: "#0a0e14", border: "none",
              padding: "5px 12px", fontSize: 11, fontWeight: 700, fontFamily: "inherit",
              cursor: "pointer", borderRadius: 2, letterSpacing: "0.05em",
              whiteSpace: "nowrap", flexShrink: 0,
            }}
          >
            ANALYZE
          </button>
        </div>

        {/* Clock — pushed to the right */}
        <div style={{ marginLeft: "auto", textAlign: "right", flexShrink: 0 }}>
          <div style={{ color: "#ff9800", fontSize: 12, fontWeight: 700 }}>{timeStr}</div>
          <div style={{ color: "#5a6a7a", fontSize: 8 }}>{dateStr}</div>
        </div>
      </header>

      {/* ═══ MAIN CONTENT ═══ */}
      {analyses.length === 0 && !loading ? (
        <div style={{
          flex: 1, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 16, opacity: 0.6,
          padding: 20,
        }}>
          <svg width="60" height="60" viewBox="0 0 80 80" fill="none">
            <rect x="5" y="5" width="70" height="70" rx="4" stroke="#ff9800" strokeWidth="1.5" opacity="0.4" />
            <path d="M15 55 L25 40 L35 48 L45 25 L55 38 L65 20" stroke="#ff9800" strokeWidth="2" fill="none" opacity="0.6" />
            <circle cx="25" cy="40" r="2" fill="#ff9800" opacity="0.8" />
            <circle cx="45" cy="25" r="2" fill="#ff9800" opacity="0.8" />
            <circle cx="65" cy="20" r="2" fill="#ff9800" opacity="0.8" />
          </svg>
          <div style={{ color: "#ff9800", fontSize: 12, letterSpacing: "0.1em", textAlign: "center" }}>
            ENTER UP TO 5 SYMBOLS
          </div>
          <div style={{ color: "#5a6a7a", fontSize: 10, textAlign: "center" }}>
            e.g. GOOGL, NVDA, MSFT, AAPL, META
          </div>
          <div style={{ color: "#00e676", fontSize: 9, textAlign: "center", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#00e676", display: "inline-block" }} />
            LIVE MARKET DATA
          </div>
          {error && (
            <div style={{ color: "#ff1744", fontSize: 10, marginTop: 8 }}>ERROR: {error}</div>
          )}
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* ═══ SIGNAL SUMMARY BAR ═══ */}
          <div style={{
            background: "#0c1018", borderBottom: "1px solid #1e2836",
            padding: "4px 8px", display: "flex", alignItems: "center",
            gap: 4, flexShrink: 0, overflowX: "auto", overscrollBehavior: "contain",
          }}>
            {loading ? (
              <div style={{ color: "#ff9800", fontSize: 11, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ display: "inline-block", width: 8, height: 8, border: "2px solid #ff980040", borderTop: "2px solid #ff9800", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
                FETCHING LIVE DATA...
              </div>
            ) : (
              analyses.map(a => (
                <div key={a.symbol} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "3px 8px", background: "#0f1419",
                  border: "1px solid #1e2836", borderRadius: 2, flexShrink: 0,
                }}>
                  <span style={{ color: "#ff9800", fontWeight: 700, fontSize: 11 }}>{a.symbol}</span>
                  <span style={{ color: a.change >= 0 ? "#00e676" : "#ff1744", fontSize: 11, fontWeight: 600 }}>
                    {a.price.toFixed(2)}
                  </span>
                  <span style={{ color: a.change >= 0 ? "#00e676" : "#ff1744", fontSize: 9 }}>
                    {a.change >= 0 ? "+" : ""}{a.change.toFixed(2)} ({a.changePct >= 0 ? "+" : ""}{a.changePct.toFixed(1)}%)
                  </span>
                  <SignalBadge signal={a.overallSignal} large />
                  <span style={{ color: "#5a6a7a", fontSize: 8 }}>
                    B:{a.buyCount} S:{a.sellCount} N:{a.neutralCount}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* ═══ CATEGORY FILTER BAR ═══ */}
          <div style={{
            background: "#0b0f15", borderBottom: "1px solid #1e2836",
            padding: "3px 8px", display: "flex", alignItems: "center",
            gap: 3, flexShrink: 0, overflowX: "auto", overscrollBehavior: "contain",
          }}>
            <button
              data-testid="button-filter-all"
              onClick={() => setActiveCategory(null)}
              type="button"
              style={{
                background: !activeCategory ? "#ff9800" : "transparent",
                color: !activeCategory ? "#0a0e14" : "#5a6a7a",
                border: `1px solid ${!activeCategory ? "#ff9800" : "#1e2836"}`,
                padding: "2px 8px", fontSize: 9, fontFamily: "inherit",
                cursor: "pointer", borderRadius: 2, fontWeight: 600,
                whiteSpace: "nowrap", flexShrink: 0,
              }}
            >
              ALL (50)
            </button>
            {CATEGORIES.map(cat => {
              const count = analyses[0]?.indicators.filter(i => i.category === cat).length || 0;
              const active = activeCategory === cat;
              return (
                <button key={cat} type="button"
                  data-testid={`button-filter-${cat.toLowerCase().replace(/\s/g, "-")}`}
                  onClick={() => setActiveCategory(active ? null : cat)}
                  style={{
                    background: active ? "#ff9800" : "transparent",
                    color: active ? "#0a0e14" : "#5a6a7a",
                    border: `1px solid ${active ? "#ff9800" : "#1e2836"}`,
                    padding: "2px 8px", fontSize: 9, fontFamily: "inherit",
                    cursor: "pointer", borderRadius: 2, fontWeight: 600,
                    whiteSpace: "nowrap", flexShrink: 0,
                  }}
                >
                  {cat.toUpperCase()} ({count})
                </button>
              );
            })}
          </div>

          {/* ═══ INDICATOR GRID ═══ */}
          <div style={{
            flex: 1, overflowY: "auto", overflowX: "hidden",
            overscrollBehavior: "contain", padding: 4,
          }}>
            {loading ? (
              <div style={{ color: "#ff9800", padding: 40, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } } @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }`}</style>
                <span style={{ display: "inline-block", width: 24, height: 24, border: "2px solid #ff980030", borderTop: "2px solid #ff9800", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em" }}>FETCHING LIVE MARKET DATA</div>
                <div style={{ fontSize: 9, color: "#5a6a7a", animation: "pulse 1.5s ease-in-out infinite" }}>Retrieving OHLCV data and computing 50 indicators...</div>
              </div>
            ) : (
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
                gap: 3,
              }}>
                {analyses.length > 0 && filteredIndicators(analyses[0].indicators).map((indicator, idx) => (
                  <IndicatorPanel key={indicator.id} indicator={indicator} analyses={analyses} index={idx} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{
        borderTop: "1px solid #1e2836", padding: "2px 10px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        background: "#080c10", flexShrink: 0, fontSize: 8,
      }}>
        <span style={{ color: "#3a4a5a" }}>NOT FINANCIAL ADVICE</span>
        {fetchedAt && (
          <span style={{ color: "#5a6a7a", display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 5, height: 5, borderRadius: "50%", background: dataSource === "yahoo" ? "#00e676" : dataSource === "mock" ? "#ff9800" : "#00e676", display: "inline-block" }} />
            {dataSource === "yahoo" ? "YAHOO FINANCE" : dataSource === "mock" ? "SIMULATED DATA" : "LIVE DATA"} · {new Date(fetchedAt).toLocaleTimeString("en-US", { hour12: false })}
          </span>
        )}
        <PerplexityAttribution />
      </div>
    </div>
  );
}

function IndicatorPanel({ indicator, analyses, index }: {
  indicator: IndicatorResult; analyses: StockAnalysis[]; index: number;
}) {
  return (
    <div data-testid={`panel-indicator-${indicator.id}`} style={{
      background: "#0f1419", border: "1px solid #1e2836", borderRadius: 2,
      overflow: "hidden", contentVisibility: "auto", containIntrinsicSize: "0 auto",
    }}>
      {/* Panel Header */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "3px 6px", background: "#0c1018", borderBottom: "1px solid #1e2836",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, overflow: "hidden" }}>
          <span style={{ color: "#5a6a7a", fontSize: 8, fontWeight: 700, flexShrink: 0 }}>
            {String(index + 1).padStart(2, "0")}
          </span>
          <span style={{
            color: "#e0e8f0", fontSize: 10, fontWeight: 700, letterSpacing: "0.03em",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {indicator.shortName}
          </span>
        </div>
        <CategoryTag category={indicator.category} />
      </div>

      {/* Full name */}
      <div style={{
        padding: "1px 6px", borderBottom: "1px solid #1e283640",
        fontSize: 8, color: "#5a6a7a", letterSpacing: "0.05em",
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      }}>
        {indicator.name}
      </div>

      {/* Stock rows */}
      {analyses.map(a => {
        const ind = a.indicators.find(i => i.id === indicator.id);
        if (!ind) return null;
        return (
          <div key={a.symbol} style={{
            display: "flex", alignItems: "center",
            gap: 4, padding: "2px 6px",
            borderBottom: "1px solid #0a0e1440", fontSize: 10,
            flexWrap: "nowrap", minWidth: 0,
          }}>
            <span style={{
              color: "#ff9800", fontWeight: 700, fontSize: 10,
              width: 44, flexShrink: 0,
            }}>
              {a.symbol}
            </span>
            <span style={{
              color: "#e0e8f0", fontWeight: 500, fontSize: 10,
              flex: "1 1 0", minWidth: 0, overflow: "hidden",
              textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>
              {ind.value}
              {ind.details && (
                <span style={{ color: "#5a6a7a", fontSize: 8, marginLeft: 4 }}>
                  {ind.details}
                </span>
              )}
            </span>
            <TrendArrow trend={ind.trend} />
            <SignalBadge signal={ind.signal} />
          </div>
        );
      })}
    </div>
  );
}
