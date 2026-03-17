import { z } from "zod";

// No database needed - this is a real-time data app
// All data comes from the finance API

export const stockSymbolSchema = z.object({
  symbols: z.array(z.string().min(1).max(10)).min(1).max(5),
});

export type StockSymbolInput = z.infer<typeof stockSymbolSchema>;

export interface OHLCVData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorResult {
  name: string;
  shortName: string;
  category: string;
  values: Record<string, number | string>; // symbol -> value
  signals: Record<string, "BULLISH" | "BEARISH" | "NEUTRAL">; // symbol -> signal
  description: string;
}

export interface StockData {
  symbol: string;
  data: OHLCVData[];
}
