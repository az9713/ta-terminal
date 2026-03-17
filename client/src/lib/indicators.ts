// ============================================================
// 50 Technical Indicators Engine
// All computations done client-side from OHLCV data
// ============================================================

export interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Signal = "STRONG BUY" | "BUY" | "NEUTRAL" | "SELL" | "STRONG SELL";

export interface IndicatorResult {
  id: string;
  name: string;
  shortName: string;
  category: string;
  value: string;
  signal: Signal;
  trend: "up" | "down" | "flat";
  details?: string;
}

// Helper functions
function sma(data: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) { result.push(NaN); continue; }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j];
    result.push(sum / period);
  }
  return result;
}

function ema(data: number[], period: number): number[] {
  const result: number[] = [];
  const k = 2 / (period + 1);
  let prev = NaN;
  for (let i = 0; i < data.length; i++) {
    if (isNaN(prev)) {
      if (i < period - 1) { result.push(NaN); continue; }
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += data[j];
      prev = sum / period;
      result.push(prev);
    } else {
      prev = data[i] * k + prev * (1 - k);
      result.push(prev);
    }
  }
  return result;
}

function wma(data: number[], period: number): number[] {
  const result: number[] = [];
  const denom = (period * (period + 1)) / 2;
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) { result.push(NaN); continue; }
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - period + 1 + j] * (j + 1);
    }
    result.push(sum / denom);
  }
  return result;
}

function stdDev(data: number[], period: number): number[] {
  const means = sma(data, period);
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (isNaN(means[i])) { result.push(NaN); continue; }
    let sumSq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sumSq += (data[j] - means[i]) ** 2;
    }
    result.push(Math.sqrt(sumSq / period));
  }
  return result;
}

function trueRange(high: number[], low: number[], close: number[]): number[] {
  const result: number[] = [high[0] - low[0]];
  for (let i = 1; i < high.length; i++) {
    const tr = Math.max(
      high[i] - low[i],
      Math.abs(high[i] - close[i - 1]),
      Math.abs(low[i] - close[i - 1])
    );
    result.push(tr);
  }
  return result;
}

function last(arr: number[]): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (!isNaN(arr[i])) return arr[i];
  }
  return NaN;
}

function prevValid(arr: number[], offset = 1): number {
  let count = 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (!isNaN(arr[i])) {
      if (count === offset) return arr[i];
      count++;
    }
  }
  return NaN;
}

function formatNum(n: number, decimals = 2): string {
  if (isNaN(n) || !isFinite(n)) return "N/A";
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return n.toFixed(decimals);
}

function trendFromValues(current: number, previous: number): "up" | "down" | "flat" {
  if (isNaN(current) || isNaN(previous)) return "flat";
  const diff = current - previous;
  if (Math.abs(diff / (previous || 1)) < 0.001) return "flat";
  return diff > 0 ? "up" : "down";
}

// ============================================================
// COMPUTE ALL 50 INDICATORS
// ============================================================
export function computeAllIndicators(data: OHLCV[]): IndicatorResult[] {
  if (!data || data.length < 50) {
    console.warn('Insufficient data for indicators:', data?.length);
    return [];
  }

  const closes = data.map(d => d.close);
  const highs = data.map(d => d.high);
  const lows = data.map(d => d.low);
  const opens = data.map(d => d.open);
  const volumes = data.map(d => d.volume);
  const n = closes.length;
  const results: IndicatorResult[] = [];

  // Pre-compute commonly used values
  const sma5 = sma(closes, 5);
  const sma10 = sma(closes, 10);
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, 50);
  const sma100 = sma(closes, 100);
  const sma200 = sma(closes, 200);
  const ema5 = ema(closes, 5);
  const ema10 = ema(closes, 10);
  const ema12 = ema(closes, 12);
  const ema20 = ema(closes, 20);
  const ema26 = ema(closes, 26);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);
  const tr = trueRange(highs, lows, closes);
  const atr14 = ema(tr, 14);
  const price = closes[n - 1];
  const prevPrice = closes[n - 2];

  try { // ── 1. RSI (14) ──
  (() => {
    const period = 14;
    let avgGain = 0, avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff > 0) avgGain += diff; else avgLoss += Math.abs(diff);
    }
    avgGain /= period; avgLoss /= period;
    for (let i = period + 1; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (diff < 0 ? Math.abs(diff) : 0)) / period;
    }
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);
    const signal: Signal = rsi > 70 ? "SELL" : rsi > 60 ? "NEUTRAL" : rsi < 30 ? "BUY" : rsi < 40 ? "NEUTRAL" : "NEUTRAL";
    results.push({ id: "rsi", name: "Relative Strength Index", shortName: "RSI(14)", category: "Momentum", value: formatNum(rsi), signal, trend: rsi > 50 ? "up" : rsi < 50 ? "down" : "flat" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 2. MACD ──
  (() => {
    const macdLine: number[] = [];
    for (let i = 0; i < n; i++) macdLine.push(ema12[i] - ema26[i]);
    const signalLine = ema(macdLine.map(v => isNaN(v) ? 0 : v), 9);
    const macdVal = last(macdLine);
    const sigVal = last(signalLine);
    const histogram = macdVal - sigVal;
    const prevHist = prevValid(macdLine.map((v, i) => v - (signalLine[i] || 0)));
    const signal: Signal = histogram > 0 && histogram > prevHist ? "BUY" : histogram < 0 && histogram < prevHist ? "SELL" : "NEUTRAL";
    results.push({ id: "macd", name: "MACD (12,26,9)", shortName: "MACD", category: "Momentum", value: formatNum(macdVal), signal, trend: histogram > 0 ? "up" : "down", details: `Signal: ${formatNum(sigVal)} | Hist: ${formatNum(histogram)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 3. Stochastic %K ──
  (() => {
    const period = 14;
    const kValues: number[] = [];
    for (let i = 0; i < n; i++) {
      if (i < period - 1) { kValues.push(NaN); continue; }
      let hh = -Infinity, ll = Infinity;
      for (let j = i - period + 1; j <= i; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
      kValues.push(hh === ll ? 50 : ((closes[i] - ll) / (hh - ll)) * 100);
    }
    const dValues = sma(kValues, 3);
    const k = last(kValues);
    const d = last(dValues);
    const signal: Signal = k > 80 ? "SELL" : k < 20 ? "BUY" : k > d ? "BUY" : k < d ? "SELL" : "NEUTRAL";
    results.push({ id: "stoch", name: "Stochastic Oscillator", shortName: "STOCH(14,3)", category: "Momentum", value: `%K: ${formatNum(k)}`, signal, trend: k > d ? "up" : "down", details: `%D: ${formatNum(d)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 4. Williams %R ──
  (() => {
    const period = 14;
    let hh = -Infinity, ll = Infinity;
    for (let j = n - period; j < n; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
    const wr = hh === ll ? -50 : ((hh - price) / (hh - ll)) * -100;
    const signal: Signal = wr < -80 ? "BUY" : wr > -20 ? "SELL" : "NEUTRAL";
    results.push({ id: "willr", name: "Williams %R", shortName: "%R(14)", category: "Momentum", value: formatNum(wr), signal, trend: wr > -50 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 5. CCI (20) ──
  (() => {
    const period = 20;
    const tp = closes.map((c, i) => (highs[i] + lows[i] + c) / 3);
    const tpSma = sma(tp, period);
    const tpVal = last(tp);
    const tpMean = last(tpSma);
    let meanDev = 0;
    for (let j = n - period; j < n; j++) meanDev += Math.abs(tp[j] - tpMean);
    meanDev /= period;
    const cci = meanDev === 0 ? 0 : (tpVal - tpMean) / (0.015 * meanDev);
    const signal: Signal = cci > 100 ? "BUY" : cci < -100 ? "SELL" : "NEUTRAL";
    results.push({ id: "cci", name: "Commodity Channel Index", shortName: "CCI(20)", category: "Momentum", value: formatNum(cci), signal, trend: cci > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 6. ADX (14) ──
  (() => {
    const period = 14;
    const plusDM: number[] = [0], minusDM: number[] = [0];
    for (let i = 1; i < n; i++) {
      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];
      plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
      minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
    }
    const smoothPlusDM = ema(plusDM, period);
    const smoothMinusDM = ema(minusDM, period);
    const smoothTR = ema(tr, period);
    const plusDI: number[] = [];
    const minusDI: number[] = [];
    const dx: number[] = [];
    for (let i = 0; i < n; i++) {
      const pdi = smoothTR[i] === 0 ? 0 : (smoothPlusDM[i] / smoothTR[i]) * 100;
      const mdi = smoothTR[i] === 0 ? 0 : (smoothMinusDM[i] / smoothTR[i]) * 100;
      plusDI.push(pdi);
      minusDI.push(mdi);
      const sum = pdi + mdi;
      dx.push(sum === 0 ? 0 : (Math.abs(pdi - mdi) / sum) * 100);
    }
    const adxLine = ema(dx, period);
    const adx = last(adxLine);
    const pdi = last(plusDI);
    const mdi = last(minusDI);
    const signal: Signal = adx > 25 && pdi > mdi ? "BUY" : adx > 25 && mdi > pdi ? "SELL" : "NEUTRAL";
    results.push({ id: "adx", name: "Average Directional Index", shortName: "ADX(14)", category: "Trend", value: formatNum(adx), signal, trend: adx > 25 ? (pdi > mdi ? "up" : "down") : "flat", details: `+DI: ${formatNum(pdi)} | -DI: ${formatNum(mdi)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 7. ATR (14) ──
  (() => {
    const atr = last(atr14);
    const prevAtr = prevValid(atr14);
    const signal: Signal = atr > prevAtr ? "NEUTRAL" : "NEUTRAL";
    results.push({ id: "atr", name: "Average True Range", shortName: "ATR(14)", category: "Volatility", value: formatNum(atr), signal, trend: trendFromValues(atr, prevAtr), details: `${formatNum((atr / price) * 100)}% of price` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 8. Bollinger Bands (20,2) ──
  (() => {
    const mid = last(sma20);
    const sd = last(stdDev(closes, 20));
    const upper = mid + 2 * sd;
    const lower = mid - 2 * sd;
    const pctB = sd === 0 ? 0.5 : (price - lower) / (upper - lower);
    const signal: Signal = pctB > 1 ? "SELL" : pctB < 0 ? "BUY" : pctB > 0.8 ? "SELL" : pctB < 0.2 ? "BUY" : "NEUTRAL";
    results.push({ id: "bb", name: "Bollinger Bands", shortName: "BB(20,2)", category: "Volatility", value: `%B: ${formatNum(pctB * 100)}%`, signal, trend: pctB > 0.5 ? "up" : "down", details: `U: ${formatNum(upper)} | L: ${formatNum(lower)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 9. Bollinger Bandwidth ──
  (() => {
    const mid = last(sma20);
    const sd = last(stdDev(closes, 20));
    const upper = mid + 2 * sd;
    const lower = mid - 2 * sd;
    const bw = mid === 0 ? 0 : ((upper - lower) / mid) * 100;
    const prevSd = prevValid(stdDev(closes, 20), 5);
    const prevMid = prevValid(sma20, 5);
    const prevBw = prevMid === 0 ? 0 : ((4 * prevSd) / prevMid) * 100;
    const signal: Signal = bw < prevBw ? "NEUTRAL" : "NEUTRAL";
    results.push({ id: "bbw", name: "Bollinger Bandwidth", shortName: "BB Width", category: "Volatility", value: formatNum(bw) + "%", signal, trend: trendFromValues(bw, prevBw) });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 10. Keltner Channels ──
  (() => {
    const midLine = last(ema20);
    const atrVal = last(atr14);
    const upper = midLine + 2 * atrVal;
    const lower = midLine - 2 * atrVal;
    const signal: Signal = price > upper ? "SELL" : price < lower ? "BUY" : "NEUTRAL";
    results.push({ id: "kc", name: "Keltner Channels", shortName: "KC(20,2)", category: "Volatility", value: `Mid: ${formatNum(midLine)}`, signal, trend: price > midLine ? "up" : "down", details: `U: ${formatNum(upper)} | L: ${formatNum(lower)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 11. SMA(10) ──
  (() => {
    const val = last(sma10);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "sma10", name: "Simple Moving Avg", shortName: "SMA(10)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 12. SMA(20) ──
  (() => {
    const val = last(sma20);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "sma20", name: "Simple Moving Avg", shortName: "SMA(20)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 13. SMA(50) ──
  (() => {
    const val = last(sma50);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "sma50", name: "Simple Moving Avg", shortName: "SMA(50)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 14. SMA(100) ──
  (() => {
    const val = last(sma100);
    if (!isNaN(val)) {
      const signal: Signal = price > val ? "BUY" : "SELL";
      results.push({ id: "sma100", name: "Simple Moving Avg", shortName: "SMA(100)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
    } else {
      results.push({ id: "sma100", name: "Simple Moving Avg", shortName: "SMA(100)", category: "Moving Avg", value: "N/A", signal: "NEUTRAL", trend: "flat" });
    }
  })(); } catch(e) { /* indicator error */ }

  try { // ── 15. SMA(200) ──
  (() => {
    const val = last(sma200);
    if (!isNaN(val)) {
      const signal: Signal = price > val ? "BUY" : "SELL";
      results.push({ id: "sma200", name: "Simple Moving Avg", shortName: "SMA(200)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
    } else {
      results.push({ id: "sma200", name: "Simple Moving Avg", shortName: "SMA(200)", category: "Moving Avg", value: "N/A", signal: "NEUTRAL", trend: "flat" });
    }
  })(); } catch(e) { /* indicator error */ }

  try { // ── 16. EMA(10) ──
  (() => {
    const val = last(ema10);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "ema10", name: "Exponential Moving Avg", shortName: "EMA(10)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 17. EMA(20) ──
  (() => {
    const val = last(ema20);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "ema20", name: "Exponential Moving Avg", shortName: "EMA(20)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 18. EMA(50) ──
  (() => {
    const val = last(ema50);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "ema50", name: "Exponential Moving Avg", shortName: "EMA(50)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 19. EMA(200) ──
  (() => {
    const val = last(ema200);
    if (!isNaN(val)) {
      const signal: Signal = price > val ? "BUY" : "SELL";
      results.push({ id: "ema200", name: "Exponential Moving Avg", shortName: "EMA(200)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
    } else {
      results.push({ id: "ema200", name: "Exponential Moving Avg", shortName: "EMA(200)", category: "Moving Avg", value: "N/A", signal: "NEUTRAL", trend: "flat" });
    }
  })(); } catch(e) { /* indicator error */ }

  try { // ── 20. WMA(20) ──
  (() => {
    const wmaVals = wma(closes, 20);
    const val = last(wmaVals);
    const signal: Signal = price > val ? "BUY" : "SELL";
    results.push({ id: "wma20", name: "Weighted Moving Avg", shortName: "WMA(20)", category: "Moving Avg", value: formatNum(val), signal, trend: price > val ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 21. VWAP ──
  (() => {
    let cumVol = 0, cumTP = 0;
    for (let i = Math.max(0, n - 20); i < n; i++) {
      const tp = (highs[i] + lows[i] + closes[i]) / 3;
      cumTP += tp * volumes[i];
      cumVol += volumes[i];
    }
    const vwap = cumVol === 0 ? price : cumTP / cumVol;
    const signal: Signal = price > vwap ? "BUY" : "SELL";
    results.push({ id: "vwap", name: "Vol Weighted Avg Price", shortName: "VWAP", category: "Moving Avg", value: formatNum(vwap), signal, trend: price > vwap ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 22. Hull MA (9) ──
  (() => {
    const period = 9;
    const halfWma = wma(closes, Math.floor(period / 2));
    const fullWma = wma(closes, period);
    const diff: number[] = [];
    for (let i = 0; i < n; i++) diff.push(2 * (halfWma[i] || 0) - (fullWma[i] || 0));
    const hull = wma(diff, Math.floor(Math.sqrt(period)));
    const val = last(hull);
    const prev = prevValid(hull);
    const signal: Signal = val > prev ? "BUY" : "SELL";
    results.push({ id: "hma", name: "Hull Moving Average", shortName: "HMA(9)", category: "Moving Avg", value: formatNum(val), signal, trend: trendFromValues(val, prev) });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 23. Ichimoku Cloud ──
  (() => {
    const tenkanPeriod = 9, kijunPeriod = 26;
    const calcMidpoint = (p: number) => {
      let hh = -Infinity, ll = Infinity;
      for (let j = n - p; j < n; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
      return (hh + ll) / 2;
    };
    const tenkan = calcMidpoint(tenkanPeriod);
    const kijun = calcMidpoint(kijunPeriod);
    const senkouA = (tenkan + kijun) / 2;
    const signal: Signal = price > Math.max(tenkan, kijun) ? "BUY" : price < Math.min(tenkan, kijun) ? "SELL" : "NEUTRAL";
    results.push({ id: "ichi", name: "Ichimoku Cloud", shortName: "ICHIMOKU", category: "Trend", value: `T: ${formatNum(tenkan)}`, signal, trend: tenkan > kijun ? "up" : "down", details: `K: ${formatNum(kijun)} | SA: ${formatNum(senkouA)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 24. Parabolic SAR ──
  (() => {
    let af = 0.02, maxAf = 0.2;
    let sar = lows[0], ep = highs[0], isLong = true;
    for (let i = 1; i < n; i++) {
      sar = sar + af * (ep - sar);
      if (isLong) {
        if (highs[i] > ep) { ep = highs[i]; af = Math.min(af + 0.02, maxAf); }
        if (lows[i] < sar) { isLong = false; sar = ep; ep = lows[i]; af = 0.02; }
      } else {
        if (lows[i] < ep) { ep = lows[i]; af = Math.min(af + 0.02, maxAf); }
        if (highs[i] > sar) { isLong = true; sar = ep; ep = highs[i]; af = 0.02; }
      }
    }
    const signal: Signal = isLong ? "BUY" : "SELL";
    results.push({ id: "psar", name: "Parabolic SAR", shortName: "PSAR", category: "Trend", value: formatNum(sar), signal, trend: isLong ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 25. OBV ──
  (() => {
    let obv = 0;
    const obvArr: number[] = [0];
    for (let i = 1; i < n; i++) {
      if (closes[i] > closes[i - 1]) obv += volumes[i];
      else if (closes[i] < closes[i - 1]) obv -= volumes[i];
      obvArr.push(obv);
    }
    const obvSma = sma(obvArr, 20);
    const signal: Signal = obv > last(obvSma) ? "BUY" : "SELL";
    results.push({ id: "obv", name: "On-Balance Volume", shortName: "OBV", category: "Volume", value: formatNum(obv), signal, trend: obv > prevValid(obvArr, 5) ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 26. MFI (14) ──
  (() => {
    const period = 14;
    let posFlow = 0, negFlow = 0;
    for (let i = n - period; i < n; i++) {
      const tp = (highs[i] + lows[i] + closes[i]) / 3;
      const prevTp = (highs[i - 1] + lows[i - 1] + closes[i - 1]) / 3;
      const rawMF = tp * volumes[i];
      if (tp > prevTp) posFlow += rawMF; else negFlow += rawMF;
    }
    const mfi = negFlow === 0 ? 100 : 100 - 100 / (1 + posFlow / negFlow);
    const signal: Signal = mfi > 80 ? "SELL" : mfi < 20 ? "BUY" : "NEUTRAL";
    results.push({ id: "mfi", name: "Money Flow Index", shortName: "MFI(14)", category: "Volume", value: formatNum(mfi), signal, trend: mfi > 50 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 27. A/D Line ──
  (() => {
    let adl = 0;
    const adlArr: number[] = [];
    for (let i = 0; i < n; i++) {
      const mfm = highs[i] === lows[i] ? 0 : ((closes[i] - lows[i]) - (highs[i] - closes[i])) / (highs[i] - lows[i]);
      adl += mfm * volumes[i];
      adlArr.push(adl);
    }
    const adlSma = sma(adlArr, 20);
    const signal: Signal = adl > last(adlSma) ? "BUY" : "SELL";
    results.push({ id: "adl", name: "Accumulation/Distribution", shortName: "A/D Line", category: "Volume", value: formatNum(adl), signal, trend: adl > prevValid(adlArr, 5) ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 28. Chaikin Money Flow (20) ──
  (() => {
    const period = 20;
    let mfvSum = 0, volSum = 0;
    for (let i = n - period; i < n; i++) {
      const mfm = highs[i] === lows[i] ? 0 : ((closes[i] - lows[i]) - (highs[i] - closes[i])) / (highs[i] - lows[i]);
      mfvSum += mfm * volumes[i];
      volSum += volumes[i];
    }
    const cmf = volSum === 0 ? 0 : mfvSum / volSum;
    const signal: Signal = cmf > 0.05 ? "BUY" : cmf < -0.05 ? "SELL" : "NEUTRAL";
    results.push({ id: "cmf", name: "Chaikin Money Flow", shortName: "CMF(20)", category: "Volume", value: formatNum(cmf, 4), signal, trend: cmf > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 29. Volume SMA(20) vs Current ──
  (() => {
    const volSma = sma(volumes, 20);
    const avgVol = last(volSma);
    const curVol = volumes[n - 1];
    const ratio = avgVol === 0 ? 1 : curVol / avgVol;
    const signal: Signal = ratio > 1.5 ? "BUY" : ratio < 0.5 ? "SELL" : "NEUTRAL";
    results.push({ id: "volsma", name: "Volume vs 20-SMA", shortName: "VOL/SMA", category: "Volume", value: `${formatNum(ratio, 2)}x`, signal, trend: ratio > 1 ? "up" : "down", details: `Vol: ${formatNum(curVol)} | Avg: ${formatNum(avgVol)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 30. VROC (14) ──
  (() => {
    const period = 14;
    const prevVol = volumes[n - 1 - period];
    const vroc = prevVol === 0 ? 0 : ((volumes[n - 1] - prevVol) / prevVol) * 100;
    const signal: Signal = vroc > 50 ? "BUY" : vroc < -50 ? "SELL" : "NEUTRAL";
    results.push({ id: "vroc", name: "Volume Rate of Change", shortName: "VROC(14)", category: "Volume", value: formatNum(vroc) + "%", signal, trend: vroc > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 31. ROC (12) ──
  (() => {
    const period = 12;
    const prev = closes[n - 1 - period];
    const roc = prev === 0 ? 0 : ((price - prev) / prev) * 100;
    const signal: Signal = roc > 5 ? "BUY" : roc < -5 ? "SELL" : "NEUTRAL";
    results.push({ id: "roc", name: "Price Rate of Change", shortName: "ROC(12)", category: "Momentum", value: formatNum(roc) + "%", signal, trend: roc > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 32. Momentum (10) ──
  (() => {
    const mom = price - closes[n - 11];
    const signal: Signal = mom > 0 ? "BUY" : "SELL";
    results.push({ id: "mom", name: "Momentum", shortName: "MOM(10)", category: "Momentum", value: formatNum(mom), signal, trend: mom > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 33. TSI ──
  (() => {
    const diffs: number[] = [0];
    for (let i = 1; i < n; i++) diffs.push(closes[i] - closes[i - 1]);
    const absDiffs = diffs.map(d => Math.abs(d));
    const smoothed1 = ema(diffs, 25);
    const smoothed2 = ema(smoothed1, 13);
    const absSmoothed1 = ema(absDiffs, 25);
    const absSmoothed2 = ema(absSmoothed1, 13);
    const tsiVal = last(absSmoothed2) === 0 ? 0 : (last(smoothed2) / last(absSmoothed2)) * 100;
    const signal: Signal = tsiVal > 25 ? "BUY" : tsiVal < -25 ? "SELL" : "NEUTRAL";
    results.push({ id: "tsi", name: "True Strength Index", shortName: "TSI", category: "Momentum", value: formatNum(tsiVal), signal, trend: tsiVal > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 34. Ultimate Oscillator ──
  (() => {
    let bp7 = 0, tr7 = 0, bp14 = 0, tr14 = 0, bp28 = 0, tr28 = 0;
    for (let i = n - 28; i < n; i++) {
      const bpVal = closes[i] - Math.min(lows[i], closes[i - 1]);
      const trVal = Math.max(highs[i], closes[i - 1]) - Math.min(lows[i], closes[i - 1]);
      bp28 += bpVal; tr28 += trVal;
      if (i >= n - 14) { bp14 += bpVal; tr14 += trVal; }
      if (i >= n - 7) { bp7 += bpVal; tr7 += trVal; }
    }
    const avg7 = tr7 === 0 ? 0 : bp7 / tr7;
    const avg14 = tr14 === 0 ? 0 : bp14 / tr14;
    const avg28 = tr28 === 0 ? 0 : bp28 / tr28;
    const uo = ((4 * avg7 + 2 * avg14 + avg28) / 7) * 100;
    const signal: Signal = uo > 70 ? "SELL" : uo < 30 ? "BUY" : "NEUTRAL";
    results.push({ id: "uo", name: "Ultimate Oscillator", shortName: "UO", category: "Momentum", value: formatNum(uo), signal, trend: uo > 50 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 35. Awesome Oscillator ──
  (() => {
    const midPrices = closes.map((c, i) => (highs[i] + lows[i]) / 2);
    const sma5mid = sma(midPrices, 5);
    const sma34mid = sma(midPrices, 34);
    const ao: number[] = [];
    for (let i = 0; i < n; i++) ao.push((sma5mid[i] || 0) - (sma34mid[i] || 0));
    const val = last(ao);
    const prev = prevValid(ao);
    const signal: Signal = val > 0 && val > prev ? "BUY" : val < 0 && val < prev ? "SELL" : "NEUTRAL";
    results.push({ id: "ao", name: "Awesome Oscillator", shortName: "AO", category: "Momentum", value: formatNum(val), signal, trend: trendFromValues(val, prev) });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 36. Stochastic RSI ──
  (() => {
    const period = 14;
    const rsiValues: number[] = [];
    let avgGain = 0, avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff > 0) avgGain += diff; else avgLoss += Math.abs(diff);
    }
    avgGain /= period; avgLoss /= period;
    rsiValues.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
    for (let i = period + 1; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (diff < 0 ? Math.abs(diff) : 0)) / period;
      rsiValues.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
    }
    const rsiLen = rsiValues.length;
    if (rsiLen >= period) {
      let hh = -Infinity, ll = Infinity;
      for (let j = rsiLen - period; j < rsiLen; j++) { hh = Math.max(hh, rsiValues[j]); ll = Math.min(ll, rsiValues[j]); }
      const stochRsi = hh === ll ? 50 : ((rsiValues[rsiLen - 1] - ll) / (hh - ll)) * 100;
      const signal: Signal = stochRsi > 80 ? "SELL" : stochRsi < 20 ? "BUY" : "NEUTRAL";
      results.push({ id: "srsi", name: "Stochastic RSI", shortName: "SRSI(14)", category: "Momentum", value: formatNum(stochRsi), signal, trend: stochRsi > 50 ? "up" : "down" });
    } else {
      results.push({ id: "srsi", name: "Stochastic RSI", shortName: "SRSI(14)", category: "Momentum", value: "N/A", signal: "NEUTRAL", trend: "flat" });
    }
  })(); } catch(e) { /* indicator error */ }

  try { // ── 37. TRIX (15) ──
  (() => {
    const e1 = ema(closes, 15);
    const e2 = ema(e1, 15);
    const e3 = ema(e2, 15);
    const trixVal = prevValid(e3) === 0 ? 0 : ((last(e3) - prevValid(e3)) / prevValid(e3)) * 100;
    const signal: Signal = trixVal > 0 ? "BUY" : "SELL";
    results.push({ id: "trix", name: "TRIX", shortName: "TRIX(15)", category: "Momentum", value: formatNum(trixVal, 4), signal, trend: trixVal > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 38. DPO (20) ──
  (() => {
    const period = 20;
    const shift = Math.floor(period / 2) + 1;
    const idx = n - 1 - shift;
    const smaVal = idx >= 0 && idx < sma20.length ? sma20[idx] : NaN;
    const dpo = price - (isNaN(smaVal) ? 0 : smaVal);
    const signal: Signal = dpo > 0 ? "BUY" : "SELL";
    results.push({ id: "dpo", name: "Detrended Price Osc", shortName: "DPO(20)", category: "Momentum", value: formatNum(dpo), signal, trend: dpo > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 39. Mass Index ──
  (() => {
    const hlDiff = highs.map((h, i) => h - lows[i]);
    const singleEma = ema(hlDiff, 9);
    const doubleEma = ema(singleEma, 9);
    let massIdx = 0;
    for (let i = n - 25; i < n; i++) {
      if (doubleEma[i] !== 0) massIdx += (singleEma[i] || 0) / doubleEma[i];
    }
    const signal: Signal = massIdx > 27 ? "SELL" : massIdx < 26.5 ? "NEUTRAL" : "NEUTRAL";
    results.push({ id: "mass", name: "Mass Index", shortName: "MASS(25)", category: "Volatility", value: formatNum(massIdx), signal, trend: massIdx > 27 ? "down" : "up" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 40. Choppiness Index (14) ──
  (() => {
    const period = 14;
    let atrSum = 0;
    for (let i = n - period; i < n; i++) atrSum += tr[i];
    let hh = -Infinity, ll = Infinity;
    for (let j = n - period; j < n; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
    const range = hh - ll;
    const chop = range === 0 ? 50 : (Math.log10(atrSum / range) / Math.log10(period)) * 100;
    const signal: Signal = chop > 61.8 ? "NEUTRAL" : chop < 38.2 ? "BUY" : "NEUTRAL";
    results.push({ id: "chop", name: "Choppiness Index", shortName: "CHOP(14)", category: "Volatility", value: formatNum(chop), signal, trend: chop < 50 ? "up" : "flat", details: chop > 61.8 ? "Ranging" : "Trending" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 41. Standard Deviation (20) ──
  (() => {
    const sd = last(stdDev(closes, 20));
    const prevSd = prevValid(stdDev(closes, 20), 5);
    const signal: Signal = "NEUTRAL";
    results.push({ id: "stddev", name: "Standard Deviation", shortName: "STDEV(20)", category: "Volatility", value: formatNum(sd), signal, trend: trendFromValues(sd, prevSd), details: `${formatNum((sd / price) * 100)}% of price` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 42. Historical Volatility (20) ──
  (() => {
    const logReturns: number[] = [];
    for (let i = 1; i < n; i++) logReturns.push(Math.log(closes[i] / closes[i - 1]));
    const recent = logReturns.slice(-20);
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    const variance = recent.reduce((a, b) => a + (b - mean) ** 2, 0) / (recent.length - 1);
    const hv = Math.sqrt(variance * 252) * 100;
    const signal: Signal = "NEUTRAL";
    results.push({ id: "hv", name: "Historical Volatility", shortName: "HV(20)", category: "Volatility", value: formatNum(hv) + "%", signal, trend: hv > 30 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 43. Donchian Channels (20) ──
  (() => {
    const period = 20;
    let hh = -Infinity, ll = Infinity;
    for (let j = n - period; j < n; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
    const mid = (hh + ll) / 2;
    const signal: Signal = price >= hh ? "BUY" : price <= ll ? "SELL" : price > mid ? "BUY" : "SELL";
    results.push({ id: "dc", name: "Donchian Channels", shortName: "DC(20)", category: "Trend", value: `Mid: ${formatNum(mid)}`, signal, trend: price > mid ? "up" : "down", details: `H: ${formatNum(hh)} | L: ${formatNum(ll)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 44. Aroon Oscillator (25) ──
  (() => {
    const period = 25;
    let highIdx = n - period, lowIdx = n - period;
    for (let j = n - period; j < n; j++) {
      if (highs[j] >= highs[highIdx]) highIdx = j;
      if (lows[j] <= lows[lowIdx]) lowIdx = j;
    }
    const aroonUp = ((period - (n - 1 - highIdx)) / period) * 100;
    const aroonDown = ((period - (n - 1 - lowIdx)) / period) * 100;
    const aroonOsc = aroonUp - aroonDown;
    const signal: Signal = aroonOsc > 50 ? "BUY" : aroonOsc < -50 ? "SELL" : "NEUTRAL";
    results.push({ id: "aroon", name: "Aroon Oscillator", shortName: "AROON(25)", category: "Trend", value: formatNum(aroonOsc), signal, trend: aroonOsc > 0 ? "up" : "down", details: `Up: ${formatNum(aroonUp)} | Dn: ${formatNum(aroonDown)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 45. VWMA(20) ──
  (() => {
    const period = 20;
    let sumPV = 0, sumV = 0;
    for (let i = n - period; i < n; i++) { sumPV += closes[i] * volumes[i]; sumV += volumes[i]; }
    const vwma = sumV === 0 ? price : sumPV / sumV;
    const signal: Signal = price > vwma ? "BUY" : "SELL";
    results.push({ id: "vwma", name: "Vol Weighted MA", shortName: "VWMA(20)", category: "Moving Avg", value: formatNum(vwma), signal, trend: price > vwma ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 46. Force Index (13) ──
  (() => {
    const fi: number[] = [0];
    for (let i = 1; i < n; i++) fi.push((closes[i] - closes[i - 1]) * volumes[i]);
    const fiEma = ema(fi, 13);
    const val = last(fiEma);
    const signal: Signal = val > 0 ? "BUY" : "SELL";
    results.push({ id: "fi", name: "Force Index", shortName: "FI(13)", category: "Volume", value: formatNum(val), signal, trend: val > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 47. Ease of Movement (14) ──
  (() => {
    const emvArr: number[] = [0];
    for (let i = 1; i < n; i++) {
      const dm = ((highs[i] + lows[i]) / 2) - ((highs[i - 1] + lows[i - 1]) / 2);
      const br = volumes[i] === 0 ? 0 : (volumes[i] / 1e6) / (highs[i] - lows[i] || 1);
      emvArr.push(br === 0 ? 0 : dm / br);
    }
    const emvSma = sma(emvArr, 14);
    const val = last(emvSma);
    const signal: Signal = val > 0 ? "BUY" : "SELL";
    results.push({ id: "emv", name: "Ease of Movement", shortName: "EMV(14)", category: "Volume", value: formatNum(val), signal, trend: val > 0 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 48. Price Channel Position ──
  (() => {
    const period = 20;
    let hh = -Infinity, ll = Infinity;
    for (let j = n - period; j < n; j++) { hh = Math.max(hh, highs[j]); ll = Math.min(ll, lows[j]); }
    const pos = hh === ll ? 50 : ((price - ll) / (hh - ll)) * 100;
    const signal: Signal = pos > 80 ? "SELL" : pos < 20 ? "BUY" : "NEUTRAL";
    results.push({ id: "pcp", name: "Price Channel Position", shortName: "PCP(20)", category: "Trend", value: formatNum(pos) + "%", signal, trend: pos > 50 ? "up" : "down" });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 49. Elder Ray (13) ──
  (() => {
    const ema13 = ema(closes, 13);
    const emaVal = last(ema13);
    const bullPower = highs[n - 1] - emaVal;
    const bearPower = lows[n - 1] - emaVal;
    const signal: Signal = bullPower > 0 && bearPower < 0 && bearPower > prevValid(lows.map((l, i) => l - (ema13[i] || 0))) ? "BUY"
      : bearPower < 0 && bullPower > 0 ? "NEUTRAL"
      : "SELL";
    results.push({ id: "elder", name: "Elder Ray Index", shortName: "ELDER(13)", category: "Momentum", value: `Bull: ${formatNum(bullPower)}`, signal, trend: bullPower > 0 ? "up" : "down", details: `Bear: ${formatNum(bearPower)}` });
  })(); } catch(e) { /* indicator error */ }

  try { // ── 50. Coppock Curve ──
  (() => {
    const roc14: number[] = [];
    const roc11: number[] = [];
    for (let i = 0; i < n; i++) {
      roc14.push(i >= 14 ? ((closes[i] - closes[i - 14]) / closes[i - 14]) * 100 : 0);
      roc11.push(i >= 11 ? ((closes[i] - closes[i - 11]) / closes[i - 11]) * 100 : 0);
    }
    const sum = roc14.map((v, i) => v + roc11[i]);
    const coppock = wma(sum, 10);
    const val = last(coppock);
    const prev = prevValid(coppock);
    const signal: Signal = val > 0 && val > prev ? "BUY" : val < 0 && val < prev ? "SELL" : "NEUTRAL";
    results.push({ id: "copp", name: "Coppock Curve", shortName: "COPPOCK", category: "Momentum", value: formatNum(val), signal, trend: trendFromValues(val, prev) });
  })(); } catch(e) { /* indicator error */ }

  return results;
}

// ============================================================
// SYNTHESIZE SIGNALS INTO OVERALL RECOMMENDATION
// ============================================================
export function synthesizeSignal(indicators: IndicatorResult[]): { signal: Signal; buyCount: number; sellCount: number; neutralCount: number } {
  let buyScore = 0, sellScore = 0, neutralCount = 0;
  
  for (const ind of indicators) {
    switch (ind.signal) {
      case "STRONG BUY": buyScore += 2; break;
      case "BUY": buyScore += 1; break;
      case "STRONG SELL": sellScore += 2; break;
      case "SELL": sellScore += 1; break;
      default: neutralCount++; break;
    }
  }
  
  const total = buyScore + sellScore + neutralCount;
  const buyPct = buyScore / total;
  const sellPct = sellScore / total;
  
  let signal: Signal;
  if (buyPct > 0.6) signal = "STRONG BUY";
  else if (buyPct > 0.4 && buyPct > sellPct) signal = "BUY";
  else if (sellPct > 0.6) signal = "STRONG SELL";
  else if (sellPct > 0.4 && sellPct > buyPct) signal = "SELL";
  else signal = "NEUTRAL";
  
  return { signal, buyCount: buyScore, sellCount: sellScore, neutralCount };
}
