import type { Express } from "express";
import type { Server } from "http";
import https from "https";

interface OHLCVRow {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/**
 * Fetch JSON from a URL using Node's built-in https module (no dependencies).
 */
function fetchJSON(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error(`Invalid JSON from Yahoo Finance: ${data.substring(0, 200)}`));
          }
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error("Yahoo Finance request timed out"));
    });
  });
}

/**
 * Fetch OHLCV data for a single symbol from Yahoo Finance (free, no API key).
 * Uses the v8 chart endpoint with 2y range for ~500 trading days.
 */
async function fetchOHLCVForSymbol(symbol: string): Promise<OHLCVRow[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol.toUpperCase()
  )}?range=2y&interval=1d`;

  const json = await fetchJSON(url);

  const result = json?.chart?.result?.[0];
  if (!result) {
    const error = json?.chart?.error?.description || "Unknown symbol or no data";
    throw new Error(error);
  }

  const timestamps: number[] = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const opens: (number | null)[] = quote.open || [];
  const highs: (number | null)[] = quote.high || [];
  const lows: (number | null)[] = quote.low || [];
  const closes: (number | null)[] = quote.close || [];
  const volumes: (number | null)[] = quote.volume || [];

  const rows: OHLCVRow[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const c = closes[i];
    const v = volumes[i];

    // Skip rows with null values (holidays, missing data)
    if (o == null || h == null || l == null || c == null || v == null) continue;

    const d = new Date(timestamps[i] * 1000);
    const dateStr = d.toISOString().split("T")[0];

    rows.push({
      date: dateStr,
      open: +o.toFixed(2),
      high: +h.toFixed(2),
      low: +l.toFixed(2),
      close: +c.toFixed(2),
      volume: Math.round(v),
    });
  }

  return rows;
}

/**
 * Generate mock OHLCV data as a fallback when Yahoo Finance is unreachable.
 */
function generateMockOHLCV(symbol: string, days: number = 400): OHLCVRow[] {
  let seed = 0;
  for (let i = 0; i < symbol.length; i++)
    seed += symbol.charCodeAt(i) * (i + 1);
  const rng = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const basePrices: Record<string, number> = {
    GOOGL: 172, NVDA: 135, MSFT: 415, AAPL: 232, AMZN: 206,
    META: 605, TSLA: 275, AMD: 112, NFLX: 1020, AVGO: 205,
    JPM: 265, V: 340, TSM: 195, WMT: 92,
  };
  let price = basePrices[symbol.toUpperCase()] || 100 + rng() * 200;
  const volatility = 0.015 + rng() * 0.01;
  const data: OHLCVRow[] = [];
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  for (let i = 0; i < days; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    const change = (rng() - 0.48) * volatility * price;
    const open = price;
    price = Math.max(1, price + change);
    const high = Math.max(open, price) * (1 + rng() * volatility * 0.5);
    const low = Math.min(open, price) * (1 - rng() * volatility * 0.5);
    const volume = Math.floor(5000000 + rng() * 50000000);
    data.push({
      date: date.toISOString().split("T")[0],
      open: +open.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      close: +price.toFixed(2),
      volume,
    });
  }
  return data;
}

export function registerRoutes(server: Server, app: Express) {
  /**
   * GET /api/ohlcv?symbols=AAPL,NVDA,MSFT
   *
   * Returns { data: { [symbol]: OHLCV[] }, source: "yahoo" | "mock", fetchedAt: string }
   * Uses Yahoo Finance (free, no API key). Falls back to mock data if Yahoo is unreachable.
   */
  app.get("/api/ohlcv", async (req, res) => {
    try {
      const symbolsParam = (req.query.symbols as string) || "";
      const symbols = symbolsParam
        .toUpperCase()
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && /^[A-Z.\-]{1,10}$/.test(s))
        .slice(0, 5);

      if (symbols.length === 0) {
        res.status(400).json({ error: "No valid symbols provided" });
        return;
      }

      const result: Record<string, OHLCVRow[]> = {};
      const errors: string[] = [];
      let source = "yahoo";

      // Fetch each symbol from Yahoo Finance
      for (const symbol of symbols) {
        try {
          const data = await fetchOHLCVForSymbol(symbol);
          if (data.length === 0) {
            errors.push(`No data returned for ${symbol}`);
          } else {
            result[symbol] = data;
          }
        } catch (err: any) {
          console.error(`Yahoo Finance error for ${symbol}:`, err?.message);

          // Fallback to mock data
          console.log(`Using mock data for ${symbol}`);
          result[symbol] = generateMockOHLCV(symbol);
          errors.push(`${symbol}: Yahoo Finance unavailable, using simulated data`);
          source = "mixed";
        }
      }

      // If ALL symbols failed Yahoo, mark source as mock
      if (errors.length === symbols.length) {
        source = "mock";
      }

      if (Object.keys(result).length === 0) {
        res.status(404).json({
          error: "Could not fetch data for any symbol",
          details: errors,
        });
        return;
      }

      res.json({
        data: result,
        source,
        errors: errors.length > 0 ? errors : undefined,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error("OHLCV route error:", err);
      res.status(500).json({ error: err?.message || "Internal server error" });
    }
  });
}
