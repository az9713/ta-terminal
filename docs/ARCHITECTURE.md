# Bloomberg Terminal — Architecture Document

A complete technical reference for the Bloomberg Terminal-style stock market
technical analysis application. Written to be approachable for developers with
C/C++ or Java backgrounds who are new to the Node.js / React ecosystem.

---

## Table of Contents

1.  [Glossary for C/C++/Java Developers](#1-glossary-for-ccjava-developers)
2.  [System Overview](#2-system-overview)
3.  [Directory Layout](#3-directory-layout)
4.  [Request / Response Flow](#4-request--response-flow)
5.  [Client Architecture](#5-client-architecture)
6.  [Server Architecture](#6-server-architecture)
7.  [Indicator Computation Pipeline](#7-indicator-computation-pipeline)
8.  [Build Pipeline](#8-build-pipeline)
9.  [Data Model](#9-data-model)
10. [Cross-Subsystem Communication](#10-cross-subsystem-communication)
11. [Styling and Theming](#11-styling-and-theming)
12. [Key Design Decisions](#12-key-design-decisions)

---

## 1. Glossary for C/C++/Java Developers

Before diving in, here are plain-English definitions of terms used throughout
this document that may be unfamiliar to developers coming from compiled,
statically-deployed languages.

**SPA (Single-Page Application)**
A web app delivered as one HTML file. The browser never navigates to a new URL
in the traditional sense; instead, JavaScript rewrites the visible content
in-place. Think of it like a C program that never forks — all UI state lives in
one long-running process inside the browser tab.

**API Endpoint**
A URL on the server that accepts HTTP requests and returns data (usually JSON).
Conceptually equivalent to a remote procedure call. `GET /api/ohlcv?symbols=AAPL`
is like calling `server.getOHLCV("AAPL")` over the network.

**Middleware**
In Express (the Node.js web framework used here), middleware is a function
inserted into the HTTP request-processing pipeline — exactly like a chain of
interceptors or filters. Each middleware function receives the request, does
something (log it, parse the body, check auth, etc.), and then calls `next()`
to pass control to the next function in the chain.

**HMR (Hot Module Replacement)**
During development, when you save a source file, only the changed JavaScript
module is sent to the browser and swapped in — without a full page reload. This
preserves application state (like a running stock analysis) while you edit CSS
or a component. Vite implements HMR over a WebSocket.

**TSX / JSX**
TypeScript/JavaScript with embedded XML-like syntax for describing UI trees.
`<div>Hello</div>` inside a `.tsx` file is syntactic sugar that the compiler
turns into `React.createElement("div", null, "Hello")` — a plain function call.

**React Component**
A function that returns a UI description (JSX). Conceptually similar to a
`paint()` method on a UI widget, but React re-calls it automatically whenever
the component's data changes.

**useState / useCallback / useEffect**
React "hooks" — special functions that let a component own persistent state,
memoize callbacks, and schedule side-effects (like timers or network requests).
The `[]` dependency array on `useEffect` is like a "run once on construction"
annotation.

**TanStack React Query**
A data-fetching and caching library. It is present as a dependency but in this
app `apiRequest()` is called imperatively inside `doAnalysis()` rather than
through React Query's declarative hooks. The `QueryClient` is configured but
mostly acts as infrastructure.

**Vite**
The build tool and development server for the client. In dev mode, Vite
transforms TypeScript/TSX files on demand (like a JIT compiler for source
files) and serves them to the browser. In production, it bundles everything
into a handful of minified `.js` files.

**esbuild**
An extremely fast JavaScript bundler written in Go. Used here to compile the
Express server from TypeScript into a single `dist/index.cjs` file for
production deployment.

**Zod**
A TypeScript-first runtime validation library — like `javax.validation` or a
hand-written `validate()` function, but with automatic TypeScript type inference.

---

## 2. System Overview

At the highest level the application is a three-tier system: browser, Node.js
server, and an external data source.

```
┌─────────────────────────────────────────────────────────────────────┐
│                          USER'S BROWSER                             │
│                                                                     │
│   React SPA (client/src/)                                           │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │  Terminal.tsx   ──►  indicators.ts (pure computation)       │   │
│   │  (all UI state)      (50 indicators, no network calls)      │   │
│   └──────────────────────────┬──────────────────────────────────┘   │
│                              │  HTTP GET /api/ohlcv?symbols=...     │
└──────────────────────────────┼──────────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │   EXPRESS SERVER    │
                    │   (server/)         │
                    │                     │
                    │  routes.ts          │
                    │  ┌───────────────┐  │
                    │  │ /api/ohlcv    │  │
                    │  └──────┬────────┘  │
                    │         │           │
                    └─────────┼───────────┘
                              │  HTTPS GET (Yahoo Finance v8 API)
                              │  no API key required
                    ┌─────────▼───────────┐
                    │   YAHOO FINANCE     │
                    │   (external)        │
                    │                     │
                    │  query1.finance.    │
                    │  yahoo.com/v8/      │
                    │  finance/chart/...  │
                    └─────────────────────┘
                    (fallback: mock data generated
                     inside the server process)
```

**What lives where:**

| Concern                        | Location             | Notes                                      |
|-------------------------------|----------------------|--------------------------------------------|
| UI rendering                  | `client/src/`        | Runs entirely in the browser               |
| Technical indicator math      | `client/src/lib/indicators.ts` | Pure functions, no I/O          |
| HTTP API                      | `server/routes.ts`   | One endpoint: `GET /api/ohlcv`             |
| Market data fetching          | `server/routes.ts`   | Yahoo Finance or seeded mock fallback      |
| Shared type contracts         | `shared/schema.ts`   | Zod schemas + TS interfaces                |

---

## 3. Directory Layout

```
bloomberg-terminal-standalone/
│
├── client/                     ← Everything that runs in the browser
│   ├── index.html              ← Single HTML shell file (SPA entry point)
│   └── src/
│       ├── main.tsx            ← React root mount point
│       ├── App.tsx             ← Router setup (wouter hash routing)
│       ├── index.css           ← Global CSS variables (Bloomberg dark theme)
│       ├── pages/
│       │   └── Terminal.tsx    ← The entire UI (~448 lines, one component)
│       ├── lib/
│       │   ├── indicators.ts   ← 50 indicator computation engine (~823 lines)
│       │   └── queryClient.ts  ← apiRequest() helper + React Query config
│       └── components/
│           ├── ui/             ← 60+ shadcn/ui primitive components
│           └── PerplexityAttribution.tsx
│
├── server/                     ← Node.js / Express backend
│   ├── index.ts                ← Entry point: app setup, listen on port 5000
│   ├── routes.ts               ← GET /api/ohlcv — Yahoo Finance + mock fallback
│   ├── vite.ts                 ← Vite dev middleware (development only)
│   └── static.ts               ← Static file serving (production only)
│
├── shared/                     ← Code shared between client and server
│   └── schema.ts               ← Zod schemas, OHLCVData, IndicatorResult, etc.
│
├── script/
│   └── build.ts                ← Production build orchestration (Vite + esbuild)
│
├── vite.config.ts              ← Vite config: aliases, root, output dir
├── tailwind.config.ts          ← Bloomberg dark theme colours
├── tsconfig.json               ← TypeScript compiler config
└── package.json                ← npm scripts: dev / build / start / check
```

---

## 4. Request / Response Flow

This section traces the full journey from a user typing "AAPL" to seeing 50
indicator panels on screen.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 1 — User types symbols                                                 │
│                                                                              │
│  Terminal.tsx, line 188–192                                                  │
│  <input value={inputValue} onChange={e => setInputValue(e.target.value)}     │
│         onKeyDown={e => { if (e.key === "Enter") handleRun(); }} />          │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │ press Enter or click ANALYZE
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 2 — handleRun() parses and validates symbols                           │
│                                                                              │
│  Terminal.tsx, lines 138–143                                                 │
│                                                                              │
│  const parsed = inputValue                                                   │
│    .toUpperCase()                                                            │
│    .split(/[,\s]+/)          // split on comma or whitespace                 │
│    .map(s => s.trim())                                                       │
│    .filter(s => s.length > 0 && /^[A-Z.]{1,10}$/.test(s))  // allow A-Z    │
│    .slice(0, 5);             // hard limit: 5 symbols max                    │
│                                                                              │
│  if (parsed.length === 0) return;                                            │
│  doAnalysis(parsed);                                                         │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 3 — doAnalysis() fires the HTTP request                                │
│                                                                              │
│  Terminal.tsx, lines 82–136                                                  │
│  queryClient.ts, lines 12–25                                                 │
│                                                                              │
│  const response = await apiRequest(                                          │
│    "GET",                                                                    │
│    `/api/ohlcv?symbols=${encodeURIComponent("AAPL,NVDA")}`                  │
│  );                                                                          │
│                                                                              │
│  apiRequest() calls fetch() — the browser's built-in HTTP client.           │
│  In development the URL is relative ("/api/ohlcv"), so it hits the same     │
│  port (5000) that Express is listening on.                                   │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │  GET /api/ohlcv?symbols=AAPL%2CNVDA
                                      │  ──── crosses the network ────────►
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 4 — Express middleware pipeline (server/index.ts)                      │
│                                                                              │
│  JSON body parser  ──►  URL-encoded parser  ──►  request logger             │
│  ──►  registerRoutes()  ──►  /api/ohlcv handler                             │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 5 — /api/ohlcv route handler validates symbols (server/routes.ts)      │
│                                                                              │
│  lines 153–165                                                               │
│  const symbols = symbolsParam                                                │
│    .toUpperCase().split(",")                                                 │
│    .map(s => s.trim())                                                       │
│    .filter(s => s.length > 0 && /^[A-Z.\-]{1,10}$/.test(s))                │
│    .slice(0, 5);                                                             │
│                                                                              │
│  if (symbols.length === 0) { res.status(400).json(...); return; }            │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 6 — fetchOHLCVForSymbol() calls Yahoo Finance (server/routes.ts)       │
│                                                                              │
│  lines 51–98                                                                 │
│                                                                              │
│  URL pattern:                                                                │
│    https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=2y&interval=1d
│                                                                              │
│  Uses Node's built-in https.get() (no third-party HTTP library).            │
│  Spoofs a browser User-Agent header because Yahoo rejects bot requests.      │
│  15-second timeout: req.setTimeout(15000, ...).                              │
│                                                                              │
│  On success: parses JSON timestamps + OHLCV arrays, skips null rows          │
│  (holidays), returns OHLCVRow[] (~500 trading days).                         │
│                                                                              │
│  On failure: falls back to generateMockOHLCV() — a seeded pseudo-random      │
│  generator (LCG algorithm) that produces ~280 weekday rows per symbol.       │
│  The seed is derived from the symbol string, so AAPL always generates the   │
│  same price series.                                                          │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 7 — Server sends JSON response                                         │
│                                                                              │
│  routes.ts, lines 204–209                                                    │
│                                                                              │
│  res.json({                                                                  │
│    data: {                                                                   │
│      "AAPL": [ { date, open, high, low, close, volume }, ... ],              │
│      "NVDA": [ ... ]                                                         │
│    },                                                                        │
│    source: "yahoo" | "mock" | "mixed",                                       │
│    errors: [...] | undefined,                                                │
│    fetchedAt: "2026-03-16T10:30:00.000Z"                                     │
│  });                                                                         │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │  ◄──── crosses the network ────────
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 8 — doAnalysis() receives data and calls computeAllIndicators()        │
│                                                                              │
│  Terminal.tsx, lines 95–116                                                  │
│                                                                              │
│  const ohlcvMap = json.data;                                                 │
│  for (const sym of syms) {                                                   │
│    const data = ohlcvMap[sym.toUpperCase()];                                 │
│    if (!data || data.length < 10) continue;   // skip bad data               │
│                                                                              │
│    const indicators = computeAllIndicators(data);  // indicators.ts         │
│    const { signal, buyCount, sellCount, neutralCount }                       │
│      = synthesizeSignal(indicators);                                         │
│    ...                                                                       │
│  }                                                                           │
│                                                                              │
│  All 50 indicators are computed in the BROWSER, not the server.             │
│  The server only provides raw price data.                                    │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 9 — synthesizeSignal() collapses 50 signals into one recommendation    │
│                                                                              │
│  indicators.ts, lines 798–823                                                │
│                                                                              │
│  Each BUY adds 1 to buyScore.  STRONG BUY adds 2.                           │
│  Each SELL adds 1 to sellScore. STRONG SELL adds 2.                         │
│  NEUTRAL increments neutralCount.                                            │
│                                                                              │
│  buyPct  = buyScore  / (buyScore + sellScore + neutralCount)                 │
│  sellPct = sellScore / (buyScore + sellScore + neutralCount)                 │
│                                                                              │
│  if   buyPct  > 0.60  →  "STRONG BUY"                                       │
│  elif buyPct  > 0.40 and buyPct > sellPct  →  "BUY"                         │
│  elif sellPct > 0.60  →  "STRONG SELL"                                      │
│  elif sellPct > 0.40 and sellPct > buyPct  →  "SELL"                        │
│  else                 →  "NEUTRAL"                                           │
└─────────────────────────────────────┬────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  STEP 10 — setAnalyses(results) triggers a React re-render                   │
│                                                                              │
│  Terminal.tsx, line 122                                                      │
│                                                                              │
│  React notices that the `analyses` state variable changed.                  │
│  It re-runs the Terminal() function and reconciles the virtual DOM.          │
│  The 50 IndicatorPanel components appear in the grid.                        │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Client Architecture

### 5.1 Component Hierarchy

```
client/index.html
│  (one <div id="root">, one <script src="/src/main.tsx">)
│
└── client/src/main.tsx
    │  Creates React root, ensures hash ("#/") is set in the URL
    │  import App from "./App"
    │
    └── client/src/App.tsx
        │  Sets up wouter Router with useHashLocation
        │  (hash routing means navigation never causes a server round-trip)
        │
        └── Route path="/" → Terminal component
            │
            └── client/src/pages/Terminal.tsx  (the entire application UI)
                │
                ├── <header>
                │     ├── Logo SVG
                │     ├── <input> (stock symbols)
                │     ├── <button> ANALYZE
                │     └── Live clock (updated every second via setInterval)
                │
                ├── (empty state) — prompt to enter symbols
                │     └── Error message if previous fetch failed
                │
                └── (loaded state)
                      ├── Signal Summary Bar
                      │     └── Per-symbol: ticker, price, change, SignalBadge
                      │
                      ├── Category Filter Bar
                      │     └── ALL (50) | MOMENTUM | TREND | VOLATILITY
                      │         VOLUME | MOVING AVG
                      │
                      ├── Indicator Grid (CSS Grid, auto-fill 320px columns)
                      │     └── IndicatorPanel  ×50
                      │           ├── Panel header: index, shortName, CategoryTag
                      │           ├── Full indicator name
                      │           └── Per-symbol row: ticker, value, TrendArrow,
                      │               SignalBadge
                      │
                      └── Footer
                            ├── "NOT FINANCIAL ADVICE"
                            ├── Data source indicator (green=live, orange=mock)
                            └── PerplexityAttribution
```

**Inline sub-components** (defined at the bottom of Terminal.tsx):

| Component       | Purpose                                             | Lines      |
|----------------|-----------------------------------------------------|------------|
| `SignalBadge`  | Coloured pill showing STRONG BUY / BUY / etc.       | 30–42      |
| `TrendArrow`   | ▲ / ▼ / ◆ based on `"up" / "down" / "flat"`        | 44–48      |
| `CategoryTag`  | Tiny coloured label (Momentum, Trend, etc.)         | 50–65      |
| `IndicatorPanel` | Full indicator card with per-symbol rows          | 376–448    |

### 5.2 State Variables (Terminal.tsx, lines 68–75)

```typescript
const [inputValue, setInputValue]     = useState("");
// The raw text in the symbol input box.

const [analyses, setAnalyses]         = useState<StockAnalysis[]>([]);
// Array of results, one element per successfully analysed symbol.
// Each element contains: symbol, price, change, 50 indicators, overallSignal.

const [loading, setLoading]           = useState(false);
// True while the network request + computation is in flight.
// Controls spinner visibility.

const [activeCategory, setActiveCategory] = useState<string | null>(null);
// Which category filter button is selected. null = show all 50 indicators.

const [clock, setClock]               = useState(new Date());
// Updated every second by a setInterval in a useEffect.

const [error, setError]               = useState<string | null>(null);
// Non-fatal errors (e.g., one symbol failed, others succeeded).

const [fetchedAt, setFetchedAt]       = useState<string | null>(null);
// ISO timestamp from the server response, shown in the footer.

const [dataSource, setDataSource]     = useState<string | null>(null);
// "yahoo" | "mock" | "mixed" — controls footer dot colour.
```

### 5.3 Key Functions (Terminal.tsx)

**`handleRun()`** (lines 138–143)
Entry point triggered by the Analyze button or Enter key. Parses and sanitises
the input string, then calls `doAnalysis()`.

```typescript
const handleRun = useCallback(() => {
  const parsed = inputValue.toUpperCase()
    .split(/[,\s]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0 && /^[A-Z.]{1,10}$/.test(s))
    .slice(0, 5);
  if (parsed.length === 0) return;
  doAnalysis(parsed);
}, [inputValue, doAnalysis]);
```

**`doAnalysis()`** (lines 82–136)
The core async function. Manages loading state, calls the server, processes
each symbol, and updates `analyses`. Wrapped in `useCallback` to avoid
unnecessary re-creation on every render — analogous to storing a function
pointer as a member variable in C++.

**`filteredIndicators()`** (lines 145–148)
Pure filter: returns all 50 indicators or only those matching `activeCategory`.

### 5.4 The `queryClient.ts` Bridge

`client/src/lib/queryClient.ts` provides two things:

1. **`apiRequest()`** — a thin wrapper over the browser `fetch()` API that
   throws an `Error` on non-2xx HTTP status codes.

   ```typescript
   // queryClient.ts, lines 12–25
   export async function apiRequest(
     method: string,
     url: string,
     data?: unknown,
   ): Promise<Response> {
     const res = await fetch(`${API_BASE}${url}`, {
       method,
       headers: data ? { "Content-Type": "application/json" } : {},
       body: data ? JSON.stringify(data) : undefined,
     });
     await throwIfResNotOk(res);
     return res;
   }
   ```

   `API_BASE` is an empty string in development (same-origin requests to
   port 5000) and can be overridden by the build system for deployments behind
   a reverse proxy.

2. **`queryClient`** — a configured TanStack `QueryClient` instance with
   `staleTime: Infinity` and `retry: false`. These settings mean cached data
   never goes stale automatically and failed requests are not retried. In this
   app, data fetching is done imperatively inside `doAnalysis()`, not through
   React Query hooks, but the `QueryClient` is exported for future use and as
   infrastructure for the `getQueryFn` helper.

---

## 6. Server Architecture

### 6.1 Express Middleware Pipeline

Every HTTP request passes through this pipeline in order:

```
Incoming HTTP Request
        │
        ▼
┌───────────────────────────────────────────────────────────────────┐
│  express.json()                                    (index.ts:15)  │
│  Parses the request body from raw bytes into a JavaScript object  │
│  when Content-Type is "application/json".                         │
│  Attaches parsed object to req.body.                              │
│  (Also stores raw buffer in req.rawBody for HMAC verification.)   │
└───────────────────────────────┬───────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│  express.urlencoded({ extended: false })           (index.ts:23)  │
│  Parses HTML form submissions (application/x-www-form-urlencoded)│
│  into req.body fields.                                            │
└───────────────────────────────┬───────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│  Request Logger                                    (index.ts:36)  │
│  Patches res.json to capture the response body, then on the      │
│  "finish" event logs: METHOD PATH STATUS DURATIONms :: {body}    │
│  Only logs paths that start with "/api".                          │
└───────────────────────────────┬───────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│  registerRoutes()                                 (routes.ts:145) │
│                                                                   │
│  GET /api/ohlcv?symbols=...                                       │
│    1. Validate + sanitise symbol list (max 5, regex A-Z.\-)      │
│    2. For each symbol: fetchOHLCVForSymbol() or generateMockOHLCV │
│    3. Respond with JSON: { data, source, errors?, fetchedAt }     │
└───────────────────────────────┬───────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│  Error Handler (4-arg middleware)                  (index.ts:65)  │
│  Catches any Error thrown by a route handler.                     │
│  Returns: { message } with status 500 (or err.status if set).    │
└───────────────────────────────┬───────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────┐  ┌───────────────────────┐
│  DEV: Vite middleware          (vite.ts) │  │ PROD: Static files    │
│  Transforms .tsx on demand.             │  │ Serves dist/public/.  │
│  Handles HMR WebSocket at /vite-hmr.   │  │ Catch-all → index.html│
│  Catch-all → transformed index.html.   │  │ (for SPA deep links). │
└──────────────────────────────────────────┘  └───────────────────────┘
```

### 6.2 Yahoo Finance Fetching (routes.ts)

**`fetchJSON(url)`** (lines 17–45)
A promise-wrapped Node.js `https.get()` call. Important details:
- Sends a browser-like `User-Agent` header — Yahoo Finance's API blocks requests
  that identify themselves as bots or server-side scripts.
- 15-second timeout. If Yahoo doesn't respond in time, the promise rejects
  and the route falls back to mock data.
- No third-party HTTP library (e.g., axios) is used. This keeps the server
  bundle small.

**`fetchOHLCVForSymbol(symbol)`** (lines 51–98)
Constructs the Yahoo Finance v8 Chart API URL:

```
https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=2y&interval=1d
```

The response is a nested JSON object. The relevant data is at:
```
json.chart.result[0].timestamp          // array of Unix epoch seconds
json.chart.result[0].indicators.quote[0].open
json.chart.result[0].indicators.quote[0].high
json.chart.result[0].indicators.quote[0].low
json.chart.result[0].indicators.quote[0].close
json.chart.result[0].indicators.quote[0].volume
```

Rows where any value is `null` are skipped (these represent market holidays or
data gaps). Values are rounded to 2 decimal places for compactness.

**`generateMockOHLCV(symbol, days=400)`** (lines 103–143)
A deterministic pseudo-random price series using a
**Linear Congruential Generator (LCG)**:

```typescript
// The seed is derived from the symbol name.
let seed = 0;
for (let i = 0; i < symbol.length; i++)
  seed += symbol.charCodeAt(i) * (i + 1);

const rng = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;  // classic LCG
  return seed / 0x7fffffff;                           // normalise to [0, 1)
};
```

This means AAPL always produces the same mock prices regardless of when the
server is started. The `& 0x7fffffff` mask clamps to 31-bit integers, matching
the POSIX `rand()` constants. Weekend days (getDay() === 0 or 6) are skipped.

### 6.3 Data Source Tracking

The route handler tracks whether Yahoo Finance succeeded per-symbol:

```
All symbols from Yahoo → source = "yahoo"
Some from Yahoo, some mock → source = "mixed"
All from mock → source = "mock"
```

This value is sent in the response and displayed as a coloured dot in the
footer: green for live data, orange for simulated.

---

## 7. Indicator Computation Pipeline

All 50 indicators are computed **in the browser** from raw OHLCV data.
No indicator math happens on the server.

### 7.1 Pipeline Overview

```
fetchOHLCVForSymbol() returns OHLCVRow[] (server)
         │
         │ JSON over HTTP
         ▼
doAnalysis() receives json.data (browser)
         │
         ▼
computeAllIndicators(data: OHLCV[])   ← indicators.ts, line 136
         │
         ├── Guard: if data.length < 50, return []
         │
         ├── STEP A: Extract parallel number arrays
         │     closes  = data.map(d => d.close)   // length N
         │     highs   = data.map(d => d.high)
         │     lows    = data.map(d => d.low)
         │     opens   = data.map(d => d.open)
         │     volumes = data.map(d => d.volume)
         │
         ├── STEP B: Pre-compute commonly reused moving averages
         │     sma5, sma10, sma20, sma50, sma100, sma200
         │     ema5, ema10, ema12, ema20, ema26, ema50, ema200
         │     tr (True Range), atr14
         │     price = closes[N-1], prevPrice = closes[N-2]
         │
         ├── STEP C: 50 individual indicator computations
         │     Each wrapped in try { (() => { ... })(); } catch(e) {}
         │     The IIFE (Immediately Invoked Function Expression) pattern
         │     provides a local scope so each indicator's variables don't
         │     pollute each other. The outer try/catch isolates failures
         │     so one broken indicator does not abort the other 49.
         │
         │     Each indicator pushes one IndicatorResult onto results[].
         │
         └── return results  (IndicatorResult[], length 0–50)
                  │
                  ▼
         synthesizeSignal(indicators)
                  │
                  ▼
         { signal, buyCount, sellCount, neutralCount }
```

### 7.2 Helper Functions (indicators.ts, lines 29–131)

These are pure functions with no side effects, analogous to static utility
methods in Java:

| Function             | Purpose                                                    |
|---------------------|------------------------------------------------------------|
| `sma(data, period)` | Simple Moving Average — unweighted mean of last N values   |
| `ema(data, period)` | Exponential Moving Average — recent values weighted more   |
| `wma(data, period)` | Weighted Moving Average — linearly increasing weights      |
| `stdDev(data, period)` | Population standard deviation over a rolling window     |
| `trueRange(high, low, close)` | True Range: accounts for gaps between sessions |
| `last(arr)`         | Last non-NaN value in an array                             |
| `prevValid(arr, offset)` | Nth-from-last non-NaN value (default: second-to-last)|
| `formatNum(n, decimals)` | Human-readable number: "1.23B", "456.78K", "12.34"  |
| `trendFromValues(current, prev)` | Returns "up"/"down"/"flat" with 0.1% dead-band |

**Why NaN instead of null/undefined?**
JavaScript's `NaN` propagates through arithmetic expressions silently —
`NaN + 5 === NaN`. This is intentional: if an EMA does not yet have enough
data points to produce a value, it fills `NaN` into the array at that index,
and all subsequent calculations that depend on it also become `NaN`.
The `last()` and `prevValid()` functions skip past these `NaN` sentinels to
find the most recent valid value.

### 7.3 The IIFE + try/catch Fault Isolation Pattern

Every indicator uses this pattern:

```typescript
// indicators.ts, lines 169–187 (RSI as example)
try {
  (() => {
    const period = 14;
    // ... RSI calculation ...
    results.push({ id: "rsi", name: "...", signal, ... });
  })();
} catch(e) { /* indicator error — silently skip */ }
```

The `(() => { ... })()` syntax is an **IIFE** — a function defined and called
immediately. It creates a local scope so the `const period` inside RSI doesn't
conflict with a `const period` inside Stochastic. The outer `try/catch` means
if any indicator throws (e.g., due to unusual data), the other 49 continue
unaffected. From a C++ analogy: each indicator is like a plugin in a plugin
architecture where a crashing plugin is caught and skipped, not allowed to
crash the host.

### 7.4 Indicator Categories and List

| # | ID       | Short Name    | Category    | Signal Logic Summary                       |
|---|----------|---------------|-------------|---------------------------------------------|
| 1 | rsi      | RSI(14)       | Momentum    | >70 = SELL, <30 = BUY                      |
| 2 | macd     | MACD          | Momentum    | histogram direction vs previous             |
| 3 | stoch    | STOCH(14,3)   | Momentum    | %K vs %D and overbought/oversold zones      |
| 4 | willr    | %R(14)        | Momentum    | <-80 = BUY, >-20 = SELL                    |
| 5 | cci      | CCI(20)       | Momentum    | >100 = BUY, <-100 = SELL                   |
| 6 | adx      | ADX(14)       | Trend       | strength >25 + +DI vs -DI direction         |
| 7 | atr      | ATR(14)       | Volatility  | always NEUTRAL (pure volatility measure)   |
| 8 | bb       | BB(20,2)      | Volatility  | %B position within bands                   |
| 9 | bbw      | BB Width      | Volatility  | bandwidth trend                            |
|10 | kc       | KC(20,2)      | Volatility  | price vs Keltner channel bounds            |
|11 | sma10    | SMA(10)       | Moving Avg  | price above/below                          |
|12 | sma20    | SMA(20)       | Moving Avg  | price above/below                          |
|13 | sma50    | SMA(50)       | Moving Avg  | price above/below                          |
|14 | sma100   | SMA(100)      | Moving Avg  | price above/below                          |
|15 | sma200   | SMA(200)      | Moving Avg  | price above/below (golden/death cross base)|
|16 | ema10    | EMA(10)       | Moving Avg  | price above/below                          |
|17 | ema20    | EMA(20)       | Moving Avg  | price above/below                          |
|18 | ema50    | EMA(50)       | Moving Avg  | price above/below                          |
|19 | ema200   | EMA(200)      | Moving Avg  | price above/below                          |
|20 | wma20    | WMA(20)       | Moving Avg  | price above/below                          |
|21 | vwap     | VWAP          | Moving Avg  | rolling 20-day volume-weighted avg         |
|22 | hma      | HMA(9)        | Moving Avg  | Hull MA direction                          |
|23 | ichi     | ICHIMOKU      | Trend       | price vs Tenkan/Kijun/cloud                |
|24 | psar     | PSAR          | Trend       | long vs short position                     |
|25 | obv      | OBV           | Volume      | OBV vs its 20-SMA                          |
|26 | mfi      | MFI(14)       | Volume      | >80 = SELL, <20 = BUY                      |
|27 | adl      | A/D Line      | Volume      | ADL vs its 20-SMA                          |
|28 | cmf      | CMF(20)       | Volume      | >0.05 = BUY, <-0.05 = SELL                |
|29 | volsma   | VOL/SMA       | Volume      | volume ratio: >1.5x avg = BUY             |
|30 | vroc     | VROC(14)      | Volume      | volume rate of change                      |
|31 | roc      | ROC(12)       | Momentum    | price rate of change: >5% = BUY           |
|32 | mom      | MOM(10)       | Momentum    | raw 10-period price momentum               |
|33 | tsi      | TSI           | Momentum    | double-smoothed momentum oscillator        |
|34 | uo       | UO            | Momentum    | ultimate oscillator (7/14/28 periods)      |
|35 | ao       | AO            | Momentum    | awesome oscillator histogram direction     |
|36 | srsi     | SRSI(14)      | Momentum    | stochastic applied to RSI values           |
|37 | trix     | TRIX(15)      | Momentum    | triple-smoothed EMA direction              |
|38 | dpo      | DPO(20)       | Momentum    | detrended price oscillator                 |
|39 | mass     | MASS(25)      | Volatility  | mass index reversal signal >27             |
|40 | chop     | CHOP(14)      | Volatility  | choppiness: >61.8 = ranging                |
|41 | stddev   | STDEV(20)     | Volatility  | always NEUTRAL (informational)             |
|42 | hv       | HV(20)        | Volatility  | annualised historical volatility           |
|43 | dc       | DC(20)        | Trend       | Donchian channel position                  |
|44 | aroon    | AROON(25)     | Trend       | Aroon oscillator direction                 |
|45 | vwma     | VWMA(20)      | Moving Avg  | volume-weighted MA vs price                |
|46 | fi       | FI(13)        | Volume      | 13-period EMA of force index               |
|47 | emv      | EMV(14)       | Volume      | ease of movement                           |
|48 | pcp      | PCP(20)       | Trend       | price channel position (0–100%)            |
|49 | elder    | ELDER(13)     | Momentum    | Elder Ray bull/bear power                  |
|50 | copp     | COPPOCK       | Momentum    | Coppock curve direction                    |

---

## 8. Build Pipeline

### 8.1 Development Mode

```
npm run dev
    │
    └── cross-env NODE_ENV=development tsx server/index.ts
              │
              │  tsx: TypeScript Execute — reads .ts files directly
              │  without a separate compile step (like ts-node).
              │  Analogous to running Python source files directly
              │  rather than compiling to bytecode first.
              │
              ▼
        server/index.ts starts Express on port 5000
              │
              ├── Registers /api/ohlcv route
              │
              ├── process.env.NODE_ENV !== "production"
              │     → calls setupVite(httpServer, app)
              │
              └── server/vite.ts
                    │
                    ├── Creates a Vite server in "middleware mode"
                    │   (Vite does not bind its own port; it runs
                    │    as middleware inside the Express server)
                    │
                    ├── Configures HMR (Hot Module Replacement):
                    │   WebSocket at ws://localhost:5000/vite-hmr
                    │   When you save a .tsx file, Vite sends the
                    │   updated module over this WebSocket and the
                    │   browser hot-swaps it without a full reload.
                    │
                    └── Catch-all route: transforms client/index.html
                        (replaces src="/src/main.tsx" with a cache-busting
                         version tag) and sends it to the browser.

Request for /src/lib/indicators.ts
    → Vite transforms TypeScript → JavaScript on-the-fly
    → browser receives plain JS

Request for /api/ohlcv
    → Vite middleware passes through to Express route handler
```

### 8.2 Production Build

```
npm run build
    │
    └── tsx script/build.ts
              │
              ├── PHASE 1: Delete dist/ directory
              │
              ├── PHASE 2: Vite client build
              │     viteBuild()
              │     Reads vite.config.ts:
              │       root:   client/
              │       outDir: dist/public/
              │     Output:
              │       dist/public/index.html
              │       dist/public/assets/index-[hash].js   (bundled, minified)
              │       dist/public/assets/index-[hash].css
              │
              └── PHASE 3: esbuild server build
                    entryPoints: ["server/index.ts"]
                    bundle: true          (inlines imported modules)
                    format: "cjs"         (CommonJS, required by Node.js)
                    outfile: "dist/index.cjs"
                    minify: true
                    external: [...]       (large deps left as require() calls)

npm run start
    │
    └── cross-env NODE_ENV=production node dist/index.cjs
              │
              ├── Registers /api/ohlcv route
              │
              ├── process.env.NODE_ENV === "production"
              │     → calls serveStatic(app)
              │
              └── server/static.ts
                    ├── express.static("dist/public/")
                    │   Serves all hashed JS/CSS files.
                    └── Catch-all → dist/public/index.html
                        (ensures browser deep-links like example.com/#/
                         work even if the user refreshes)
```

### 8.3 Dev vs Prod Comparison

```
┌─────────────────────────────────┬────────────────────────────────────┐
│  DEVELOPMENT                    │  PRODUCTION                        │
├─────────────────────────────────┼────────────────────────────────────┤
│  tsx watches + runs .ts files   │  pre-compiled dist/index.cjs       │
│  Vite transforms .tsx on demand │  pre-bundled dist/public/*.js      │
│  HMR WebSocket active           │  no HMR                            │
│  Source maps available          │  minified (source maps optional)   │
│  Single port: 5000              │  single port: 5000 (or $PORT)      │
│  Slow cold start (JIT)          │  fast cold start (AOT)             │
│  ~500ms first page load         │  ~50ms first page load             │
└─────────────────────────────────┴────────────────────────────────────┘
```

---

## 9. Data Model

The shapes of the main data structures as they flow through the system:

### 9.1 OHLCV (server and client)

```typescript
// server/routes.ts, lines 5–12 (OHLCVRow — server internal)
// client/src/lib/indicators.ts, lines 6–13 (OHLCV — client export)
// shared/schema.ts, lines 13–19 (OHLCVData — shared interface)

interface OHLCV {
  date:   string;   // "2026-03-15"  (ISO 8601 date only, no time)
  open:   number;   // Opening price for the trading day
  high:   number;   // Highest price reached during the day
  low:    number;   // Lowest price reached during the day
  close:  number;   // Closing price (most important for most indicators)
  volume: number;   // Number of shares traded (integer)
}

// Typical array length: ~500 rows (2 years of trading days, ~252/year)
// Minimum required by computeAllIndicators: 50 rows
```

### 9.2 IndicatorResult (client)

```typescript
// client/src/lib/indicators.ts, lines 17–26

export interface IndicatorResult {
  id:        string;   // Unique identifier, e.g. "rsi", "macd", "bb"
  name:      string;   // Full name: "Relative Strength Index"
  shortName: string;   // Display name: "RSI(14)"
  category:  string;   // "Momentum" | "Trend" | "Volatility" |
                       //   "Volume" | "Moving Avg"
  value:     string;   // Human-readable current value: "67.43" or "%B: 78.2%"
  signal:    Signal;   // "STRONG BUY" | "BUY" | "NEUTRAL" | "SELL" | "STRONG SELL"
  trend:     "up" | "down" | "flat";   // Direction of the indicator value
  details?:  string;   // Optional secondary values: "Signal: 1.23 | Hist: 0.45"
}
```

### 9.3 StockAnalysis (Terminal.tsx)

```typescript
// Terminal.tsx, lines 6–16

interface StockAnalysis {
  symbol:       string;           // "AAPL"
  price:        number;           // Latest close price: 232.15
  change:       number;           // Price change vs previous day: +1.23
  changePct:    number;           // Percentage change: +0.53
  indicators:   IndicatorResult[]; // Array of 50 indicator results
  overallSignal: Signal;          // Synthesised signal from all 50
  buyCount:     number;           // Sum of buy scores (STRONG BUY = 2, BUY = 1)
  sellCount:    number;           // Sum of sell scores
  neutralCount: number;           // Count of NEUTRAL indicators
}
```

### 9.4 Signal Type

```typescript
// indicators.ts, line 15

export type Signal =
  | "STRONG BUY"   // buyPct > 60%
  | "BUY"          // buyPct > 40% and majority bullish
  | "NEUTRAL"      // neither side dominates
  | "SELL"         // sellPct > 40% and majority bearish
  | "STRONG SELL"; // sellPct > 60%
```

### 9.5 HTTP API Response Shape

```typescript
// The JSON returned by GET /api/ohlcv — defined implicitly in routes.ts:204

interface OHLCVResponse {
  data: {
    [symbol: string]: OHLCV[];   // e.g. { "AAPL": [...], "NVDA": [...] }
  };
  source:    "yahoo" | "mock" | "mixed";
  errors?:   string[];   // Per-symbol error messages (optional)
  fetchedAt: string;     // ISO 8601 timestamp: "2026-03-16T10:30:00.000Z"
}
```

### 9.6 Data Flow Diagram

```
Yahoo Finance API JSON                     Browser Memory
─────────────────────                      ──────────────
{                                          OHLCV[]
  chart: {                                   ↓
    result: [{              HTTP JSON      computeAllIndicators()
      timestamp: [number],  ─────────►       ↓
      indicators: {                        IndicatorResult[] (×50)
        quote: [{                            ↓
          open:   [number],               synthesizeSignal()
          high:   [number],                 ↓
          low:    [number],               Signal + counts
          close:  [number],                 ↓
          volume: [number]               StockAnalysis[]
        }]                                  ↓
      }                                   setAnalyses()  (React state)
    }]                                      ↓
  }                                       Terminal() re-renders
}                                           ↓
                                         50 × IndicatorPanel JSX
```

### 9.7 Shared Schema (shared/schema.ts)

The `shared/` directory holds types and validation schemas visible to both
the client bundle and the server bundle. This is the TypeScript equivalent of
a shared header file in C++.

```typescript
// shared/schema.ts

// Zod schema for validating incoming API requests
export const stockSymbolSchema = z.object({
  symbols: z.array(z.string().min(1).max(10)).min(1).max(5),
});
export type StockSymbolInput = z.infer<typeof stockSymbolSchema>;

// Interface matching what the server sends in json.data[symbol]
export interface OHLCVData {
  date: string; open: number; high: number;
  low: number; close: number; volume: number;
}

// Shared wrapper for a single stock's data
export interface StockData {
  symbol: string;
  data:   OHLCVData[];
}
```

Note: `shared/schema.ts` defines an `IndicatorResult` that differs slightly
from the one in `indicators.ts`. The `indicators.ts` definition is the live
one actually used at runtime; the shared schema version is legacy infrastructure
from the project template.

---

## 10. Cross-Subsystem Communication

### 10.1 How the Three Layers Connect

```
┌──────────────────────────────────────────────────────────────────────┐
│                          CLIENT (browser)                            │
│                                                                      │
│   Terminal.tsx                                                       │
│   ┌──────────────────────────────────────────────────────────────┐  │
│   │  doAnalysis()                                                │  │
│   │    │                                                         │  │
│   │    │ import { apiRequest } from "../lib/queryClient"         │  │
│   │    ▼                                                         │  │
│   │  apiRequest("GET", "/api/ohlcv?symbols=AAPL")                │  │
│   │    │                           ▲                             │  │
│   │    │  browser fetch()          │  JSON response              │  │
│   └────┼───────────────────────────┼─────────────────────────────┘  │
│        │                           │                                 │
│   ─────┼───────────────────────────┼────────── NETWORK BOUNDARY ─── │
│        │  HTTP GET                 │  HTTP 200 + JSON               │
└────────┼───────────────────────────┼─────────────────────────────────┘
         │                           │
┌────────▼───────────────────────────┴─────────────────────────────────┐
│                          SERVER (Node.js)                            │
│                                                                      │
│   server/routes.ts  →  /api/ohlcv handler                           │
│       │                                                              │
│       │ node https.get()                                             │
│       ▼                                                              │
│   Yahoo Finance (or mock)                                            │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│         CLIENT — indicator math (pure, no network)                   │
│                                                                      │
│   Terminal.tsx                                                       │
│     │                                                                │
│     │ import { computeAllIndicators, synthesizeSignal }              │
│     │   from "../lib/indicators"                                     │
│     ▼                                                                │
│   indicators.ts  ←── receives OHLCV[] from doAnalysis()             │
│                       returns IndicatorResult[]                      │
│                       (never makes network calls)                    │
└──────────────────────────────────────────────────────────────────────┘
```

### 10.2 What Each Subsystem Knows About

| Subsystem              | Knows About                          | Does NOT Know About          |
|-----------------------|--------------------------------------|-------------------------------|
| `Terminal.tsx`        | User input, React state, fetch, rendering | Indicator math internals  |
| `indicators.ts`       | OHLCV data structure, math            | React, HTTP, Yahoo Finance    |
| `queryClient.ts`      | Fetch API, base URL                   | Indicators, UI state           |
| `server/routes.ts`    | Yahoo Finance API, mock generation    | React, indicators, browser    |
| `server/index.ts`     | Express setup, middleware order       | Business logic                |
| `server/vite.ts`      | Vite internals, HMR                   | Routes, indicators            |
| `server/static.ts`    | File system, `dist/public/`           | Routes, indicators            |
| `shared/schema.ts`    | Data shapes (Zod + TypeScript)        | Rendering, network, math      |

### 10.3 Why Indicators Run Client-Side

The indicators engine (`indicators.ts`) is a pure computation library — it
takes an array of numbers and returns an array of results. There are several
reasons it runs in the browser rather than the server:

1. **No server load**: computing 50 indicators for 500 data points takes
   roughly 5–20ms in a modern browser. Offloading to the server would add
   network latency without benefit.

2. **Offline resilience**: if the network drops after initial data load, the
   user can still interact with filters and explore already-computed results.

3. **Simpler deployment**: the server only needs to handle one API endpoint.
   Adding indicator computation to the server would require serialising all 50
   results back over the wire and maintaining server state.

4. **Easier testing**: pure functions with no I/O dependencies are trivial
   to unit-test in isolation.

---

## 11. Styling and Theming

### 11.1 Bloomberg Dark Theme Palette

The app uses CSS custom properties defined in `client/src/index.css` and
referenced via Tailwind utilities in `tailwind.config.ts`.

```
Background layers (darkest to lightest):
  #080c10   footer
  #0a0e14   main background, input field
  #0b0f15   category filter bar
  #0c1018   panel headers, signal summary bar
  #0f1419   indicator panel bodies
  #141a22   page header

Accent colours:
  #ff9800   amber — brand colour, ticker symbols, ANALYZE button
  #00e676   green — BUY signal, live data indicator
  #69f0ae   light green — BUY (lighter variant)
  #ffd740   yellow — NEUTRAL signal
  #ff8a80   light red — SELL signal
  #ff1744   red — STRONG SELL, error messages

Category tag colours:
  #00e5ff   cyan — Momentum
  #ff9800   amber — Trend
  #e040fb   purple — Volatility
  #448aff   blue — Volume
  #00e676   green — Moving Avg

Border colour:
  #1e2836   standard card border
  #2a3a4e   header border (slightly lighter)
```

### 11.2 Typography

All text uses a monospace font stack, chosen to evoke a Bloomberg terminal:

```css
fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace"
```

Font sizes range from 8px (labels, secondary values) to 12px (prices, ticker
symbols). Letter-spacing is increased on labels (`0.05em`–`0.1em`) to improve
readability of uppercase text at small sizes.

### 11.3 CSS Architecture

The application uses inline styles (`style={{ ... }}` objects in JSX) for all
component-specific styling rather than CSS class names. This makes components
fully self-contained — each component's visual definition is co-located with
its logic. The tradeoff is that styles cannot be overridden via CSS selectors,
but for a terminal-style dashboard with a fixed design this is intentional.

Global styles in `index.css` define:
- CSS custom properties (`--background`, `--foreground`, etc.) consumed by
  shadcn/ui components
- The `bb-glow` class for the amber text-shadow glow on the logo
- Animation keyframes (`@keyframes spin`, `@keyframes pulse`) for the loading
  spinner

---

## 12. Key Design Decisions

### Single-Component UI

The entire application UI lives in one `Terminal.tsx` file (~448 lines).
This is a deliberate simplicity trade-off: with only one screen, the overhead
of splitting into many small files (and the indirection required to understand
the whole picture) is not justified. Sub-components (`SignalBadge`,
`TrendArrow`, `CategoryTag`, `IndicatorPanel`) are defined at the bottom of
the same file to keep related code together.

### No Database

The app is stateless on the server. Every request to `/api/ohlcv` fetches
fresh data from Yahoo Finance. There is no persistence layer — no user accounts,
no saved analyses, no cached results. The `drizzle-orm` dependency and
`db:push` script are present from the project template but not wired up.

### Yahoo Finance Without an API Key

Yahoo Finance's public chart API (`v8/finance/chart/...`) does not require
authentication for basic price history. The server spoofs a browser User-Agent
to avoid bot detection. This is a known-working approach as of early 2026,
but Yahoo Finance may change rate limits or headers at any time, hence the
mock data fallback.

### Hash-Based Routing

The wouter router uses `useHashLocation`, meaning URLs look like
`http://localhost:5000/#/` rather than `http://localhost:5000/`. Hash fragments
are handled entirely by the browser and are never sent to the server. This
means the Express catch-all route (serving `index.html` for unknown paths)
only needs to handle the case where a user navigates directly to `/` — the
hash portion is transparent to the server.

### Fault-Isolated Indicators

The try/catch IIFE pattern around each of the 50 indicators ensures that if
Yahoo Finance returns unusual data (e.g., all-zero volumes for a thinly-traded
stock, or a price series too short for a 200-period EMA), the indicator in
question silently drops out rather than crashing the page. The user sees fewer
than 50 panels but the application remains functional.

### `cross-env` for Windows Compatibility

The `dev` and `start` npm scripts use `cross-env NODE_ENV=development` and
`cross-env NODE_ENV=production`. On Unix/Mac you can write
`NODE_ENV=production node ...` directly on the command line; on Windows,
environment variable assignment before a command is not natively supported in
`cmd.exe` or PowerShell. `cross-env` normalises this across platforms.
