# Developer Guide: Bloomberg Terminal App

**Target audience:** Developers with C, C++, or Java experience who are new to full-stack web development.

This guide maps every concept you already know to its web equivalent, then walks through every layer of this codebase in detail.

---

## Table of Contents

1. [Concepts for Traditional Developers](#1-concepts-for-traditional-developers)
2. [Prerequisites and Environment Setup](#2-prerequisites-and-environment-setup)
3. [Project Structure](#3-project-structure)
4. [Development Workflow](#4-development-workflow)
5. [Understanding the Code — Step by Step](#5-understanding-the-code--step-by-step)
   - [How the Server Starts (server/index.ts)](#51-how-the-server-starts-serverindexts)
   - [How the API Works (server/routes.ts)](#52-how-the-api-works-serverroutests)
   - [How the Frontend Works (client/src/pages/Terminal.tsx)](#53-how-the-frontend-works-clientsrcpagesterminaltsx)
   - [How Indicators Work (client/src/lib/indicators.ts)](#54-how-indicators-work-clientsrclibindicatorsts)
6. [How to Add a New Feature](#6-how-to-add-a-new-feature)
7. [How to Debug](#7-how-to-debug)
8. [Common Gotchas for Traditional Developers](#8-common-gotchas-for-traditional-developers)
9. [Testing Strategy](#9-testing-strategy)
10. [Production Deployment](#10-production-deployment)

---

## 1. Concepts for Traditional Developers

Before diving into the code, here is a direct mapping from things you already know to their web equivalents.

### Entry Point: main() → server/index.ts

In C or Java there is one `main()` function where execution starts. This project has two entry points — one for the server and one for the client.

| C / Java | This project |
|---|---|
| `int main()` in your `.c` / `Main.java` | `server/index.ts` (server entry point) |
| First line executed when binary runs | First line executed when `npm run dev` starts |
| `main()` for the GUI process | `client/src/main.tsx` (browser entry point) |

The server runs as a Node.js process on your machine (or a hosting server). The client is TypeScript/React code that gets compiled to JavaScript and runs inside the user's browser. They are two completely separate execution environments.

### Compilation: javac / gcc → Vite + esbuild

| Traditional | Web equivalent |
|---|---|
| `gcc main.c -o myapp` | `npm run build` (runs Vite for client, esbuild for server) |
| `javac Main.java` | TypeScript compiler `tsc` (type-checking only, does not produce output) |
| Compile errors stop the build | TypeScript errors show in terminal and browser overlay |
| Object files (`.o`) | Intermediate build artifacts in `dist/` |
| Final executable | `dist/index.cjs` (server) + `dist/public/` (client) |

In development mode (`npm run dev`) there is no explicit compile step. The tool `tsx` runs TypeScript directly on-the-fly for the server, and `Vite` does the same for the browser. Errors surface in the terminal or browser, not as a build gate.

### Header Files: `#include` → import/export

In C you write function declarations in `.h` files and include them. In TypeScript every file is its own module. Instead of headers:

```typescript
// In C: #include "indicators.h"
// In TypeScript:
import { computeAllIndicators, synthesizeSignal } from "../lib/indicators";

// Export from indicators.ts (like the "public API" of a header):
export function computeAllIndicators(data: OHLCV[]): IndicatorResult[] { ... }
export function synthesizeSignal(indicators: IndicatorResult[]): { ... } { ... }
```

The TypeScript compiler performs static analysis across all imports, giving you the same "undefined symbol" errors you would get from a linker — at compile time.

### Makefile / pom.xml: build scripts → package.json

`package.json` is the project manifest. It does the job of a Makefile or Maven `pom.xml`:

```json
"scripts": {
  "dev":   "cross-env NODE_ENV=development tsx server/index.ts",
  "build": "tsx script/build.ts",
  "start": "cross-env NODE_ENV=production node dist/index.cjs",
  "check": "tsc"
}
```

| Makefile / Maven | package.json |
|---|---|
| `make` or `mvn compile` | `npm run build` |
| `./myapp` or `java -jar app.jar` | `npm run start` |
| `make clean && make` | `npm run build` (build script deletes `dist/` first) |
| `mvn test` | `npm run check` |

Run any script with `npm run <name>`.

### Static Linking / Dynamic Linking: Libraries → Bundling

| C / Java | Web |
|---|---|
| Static linking (`.a`, `.lib`) | Vite bundles all frontend JS into one or a few files |
| Dynamic linking (`.so`, `.dll`) | Some server packages are left as `node_modules` imports |
| `#include <stdio.h>` → libc | `import React from "react"` → bundled into the output |
| Linker removes unused symbols | Vite "tree-shakes" — removes unused exported functions |

Vite's output (`dist/public/`) contains the entire React application as static files that any web browser can load. Esbuild does the equivalent for the Node.js server, producing `dist/index.cjs`.

### Executable / Binary: Build output

| C / Java | Web |
|---|---|
| `./myapp` binary | `dist/index.cjs` — the Node.js server |
| Resource files next to binary | `dist/public/` — HTML, CSS, and JavaScript for the browser |
| Run: `./myapp` | Run: `node dist/index.cjs` (or `npm run start`) |

### Debugging: printf / gdb → console.log + Browser DevTools

| C / Java | Web |
|---|---|
| `printf("value: %d\n", x)` | `console.log("value:", x)` (server: prints to terminal; client: prints to browser console) |
| `fprintf(stderr, ...)` | `console.error(...)` |
| gdb breakpoints | Browser DevTools Sources tab (F12 → Sources → set breakpoints) |
| gdb watch expressions | Browser DevTools "Watch" panel |
| Inspect stack trace | Browser DevTools Console shows clickable stack traces |

For server-side debugging, add `console.log` calls in `server/routes.ts`. Output appears in the terminal where you ran `npm run dev`.

For client-side debugging, press F12 in the browser. The Console tab shows all `console.log` output from React components.

### Threads: pthreads / java.util.concurrent → async/await

This is probably the biggest conceptual shift. Node.js is **single-threaded**. There are no threads. Instead:

```typescript
// C / Java thinking (WRONG mental model for Node.js):
// Thread 1: send HTTP request, block waiting for response
// Thread 2: do other work

// Node.js thinking (event loop):
// Send HTTP request, register a callback, return control to the event loop.
// When the response arrives, the event loop calls your callback.

// In practice, async/await makes this look like blocking code:
async function fetchData() {
  const response = await fetch("/api/ohlcv");  // "suspends" this function
  const json = await response.json();           // suspends again
  return json;                                  // resumes and returns
}
```

`await` is a "suspension point." The event loop runs other code while waiting for I/O. No race conditions (single thread), but you must never do CPU-intensive work synchronously on the main thread or you block all requests.

---

## 2. Prerequisites and Environment Setup

### What is Node.js?

Node.js is a JavaScript/TypeScript runtime — think of it as the JVM but for JavaScript. Instead of `java -jar app.jar`, you run `node app.js`. Instead of the JVM standard library, you have Node's built-in modules (`https`, `fs`, `path`, etc.).

### Step 1: Install Node.js

1. Go to [https://nodejs.org](https://nodejs.org)
2. Download the **LTS** version (v18 or newer)
3. Run the Windows installer with default options
4. Open Git Bash (or a new terminal to pick up the PATH change)

Verify the installation:

```bash
node --version
# Should print: v18.x.x or higher

npm --version
# Should print: 9.x.x or higher
```

### What is npm?

npm (Node Package Manager) is the equivalent of Maven for Java or apt for Linux:

| Tool | Purpose |
|---|---|
| `npm install` | Download all dependencies listed in `package.json` into `node_modules/` |
| `npm install express` | Add a new dependency (updates `package.json` and `node_modules/`) |
| `npm run dev` | Run the `"dev"` script from `package.json` |

### Step 2: Get the Project

If you have a zip file, extract it to a folder such as `C:\Users\yourname\bloomberg-terminal-standalone\`.

If you are using Git:

```bash
git clone <repository-url>
cd bloomberg-terminal-standalone
```

### Step 3: Install Dependencies

```bash
cd C:/Users/simon/Downloads/bloomberg-terminal-standalone
npm install
```

This downloads every package listed in `package.json` into the `node_modules/` folder. On the first run this can take 1–3 minutes. You will see a progress bar.

`node_modules/` is the equivalent of Maven's local `.m2` repository, or a `vendor/` directory in C++ projects. It can contain thousands of folders. This is normal.

**Never edit files inside `node_modules/`** — they are regenerated by `npm install` and are not committed to source control (the `.gitignore` excludes them).

### Step 4: Start the Development Server

```bash
npm run dev
```

You should see output like:

```
12:00:00 AM [express] serving on port 5000
```

Open your browser and navigate to `http://localhost:5000`.

### Understanding package.json

```json
{
  "name": "rest-express",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev":   "cross-env NODE_ENV=development tsx server/index.ts",
    "build": "tsx script/build.ts",
    "start": "cross-env NODE_ENV=production node dist/index.cjs",
    "check": "tsc"
  },
  "dependencies": {
    "express": "^5.0.1",
    "react": "^18.3.1",
    ...
  },
  "devDependencies": {
    "typescript": "5.6.3",
    "vite": "^7.3.0",
    "tsx": "^4.20.5",
    ...
  }
}
```

- `"type": "module"` — tells Node to use ES module syntax (`import`/`export`) rather than the older CommonJS (`require`/`module.exports`)
- `dependencies` — packages needed at runtime (like `express`, `react`)
- `devDependencies` — packages needed only during development (`typescript`, `vite`, build tools)
- `cross-env` — a small helper that makes `NODE_ENV=development` syntax work on Windows (on Unix you can write `NODE_ENV=development tsx ...` directly; on Windows you cannot, so `cross-env` handles it portably)

---

## 3. Project Structure

```
bloomberg-terminal-standalone/
  client/                    # Frontend code — runs in the browser
    index.html               # The single HTML page (entry point for browser)
    src/
      main.tsx               # React bootstrap — mounts the React tree into index.html
      App.tsx                # Router — maps URL paths to page components
      pages/
        Terminal.tsx         # The entire UI (one big page component)
      lib/
        indicators.ts        # 50 technical indicator computations (pure math)
        queryClient.ts       # HTTP client wrapper (talks to the Express server)
      components/
        ui/                  # 60+ reusable UI components (buttons, dialogs, etc.)
        PerplexityAttribution.tsx

  server/                    # Backend code — runs as a Node.js process
    index.ts                 # Express server setup (the server's main())
    routes.ts                # API endpoint handler (GET /api/ohlcv)
    vite.ts                  # Dev mode: embeds Vite dev server with HMR
    static.ts                # Prod mode: serves pre-built client files

  shared/                    # Code shared between client and server
    schema.ts                # Zod validation schemas and shared TypeScript types

  script/
    build.ts                 # Build orchestration (runs Vite then esbuild)

  dist/                      # Build output — generated, never edit, not in git
    index.cjs                # Compiled server (CommonJS bundle)
    public/                  # Compiled client (HTML + JS + CSS)

  node_modules/              # Downloaded packages — generated, never edit, not in git

  package.json               # Project manifest: dependencies + npm scripts
  tsconfig.json              # TypeScript compiler configuration
  vite.config.ts             # Vite (client bundler) configuration
  tailwind.config.ts         # Tailwind CSS utility class configuration
```

### Why is there a client/ folder and a server/ folder?

Because client code and server code run in completely different environments:

- **Server** (`server/`): Runs as a Node.js process on a machine. Has access to the file system, network ports, environment variables. Never seen by the browser.
- **Client** (`client/`): Compiled to plain JavaScript, then downloaded and run by the user's browser. Has no file system access. Can only communicate with the server via HTTP requests.
- **Shared** (`shared/`): TypeScript type definitions and Zod validation schemas that are imported by both sides. Zod is a validation library — think of it as type-safe struct validation.

This separation is like having a client program and a server program in a networked C application — they are compiled separately and talk to each other via a protocol (HTTP/JSON in this case).

---

## 4. Development Workflow

### Starting Development

```bash
npm run dev
```

Under the hood this runs: `cross-env NODE_ENV=development tsx server/index.ts`

- `tsx` is a TypeScript runner — it compiles TypeScript on the fly without producing output files (like `ts-node`). Think of it as `java -cp . MainClass` but for TypeScript.
- The Express server starts on port 5000.
- The Express server also embeds a Vite development server, which handles all client-side code (`client/src/**/*.tsx`).

### Hot Module Replacement (HMR)

When you edit a `.tsx` file in `client/src/`, the browser updates **instantly** without a full page reload. This is "Hot Module Replacement" — Vite re-compiles only the changed module and pushes it to the browser over a WebSocket.

This is equivalent to a Java IDE's "hot swap" feature, but it works reliably and is zero-configuration here.

### Editing Server Code

When you edit files in `server/`, you need to restart `npm run dev`. There is no hot-reload for server code in this project. Press `Ctrl+C` to stop, then run `npm run dev` again.

### Type Checking Without Running

```bash
npm run check
```

This runs `tsc` (the TypeScript compiler) in type-check-only mode. It finds type errors across all files without starting any server. Analogous to `javac *.java` or `gcc -fsyntax-only main.c`.

```
# Example error output:
client/src/pages/Terminal.tsx:82:5 - error TS2339: Property 'xyz' does not exist on type 'StockAnalysis'.
```

TypeScript errors also appear in your terminal during `npm run dev` and as a red overlay in the browser.

### TypeScript: What It Is

TypeScript is JavaScript with static types added. It compiles to plain JavaScript. You write `.ts` / `.tsx` files; the toolchain produces `.js` files (or bundles them). The type system is checked at compile time, just like Java or C++.

`.tsx` files are TypeScript files that contain **JSX** — an HTML-like syntax extension that React uses. `<div style={{color: "red"}}>Hello</div>` inside TypeScript is JSX. The TypeScript compiler transforms it to `React.createElement("div", {style:{color:"red"}}, "Hello")`.

---

## 5. Understanding the Code — Step by Step

### 5.1 How the Server Starts (server/index.ts)

Here is the complete file with line-by-line explanation:

```typescript
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
```

**Imports.** Express is a web framework for Node.js — the equivalent of Spring (Java) or Flask (Python). It handles the low-level details of HTTP: parsing request headers, routing URLs to handler functions, writing responses.

`createServer` from Node's built-in `http` module wraps the Express app in a raw HTTP server. This is necessary because WebSockets (used by Vite's HMR) need access to the raw TCP connection, not just the Express layer.

```typescript
const app = express();
const httpServer = createServer(app);
```

`app` is the Express application — a function that receives HTTP requests and routes them to handlers. `httpServer` wraps it so we can attach WebSocket support later.

**Analogy:** In Java Servlets, you configure a `ServletContext`. In Spring, you configure an `ApplicationContext`. Here, `app` is that context.

```typescript
declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}
```

TypeScript **module augmentation** — extends the type definition of Node's built-in `IncomingMessage` class to add a `rawBody` field that does not exist by default. This is like extending a class definition in a separate header file.

```typescript
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: false }));
```

**Middleware registration.** Middleware is a function that runs on every request before it reaches your route handler. Think of it as a chain of servlet filters in Java.

`express.json()` parses the raw request body (bytes) as JSON and puts the result in `req.body`. Without this, `req.body` would be `undefined`. The `verify` callback also stashes the raw bytes in `req.rawBody` (useful for webhook signature verification).

`express.urlencoded()` does the same for form-encoded data (`application/x-www-form-urlencoded`).

**The middleware pipeline looks like this:**

```
HTTP Request
    │
    ▼
express.json()     ← parse JSON body into req.body
    │
    ▼
express.urlencoded() ← parse form body
    │
    ▼
request logger     ← log timing and response
    │
    ▼
Route handlers     ← your actual logic (app.get, app.post, ...)
    │
    ▼
Error handler      ← catches any thrown errors
    │
    ▼
HTTP Response
```

```typescript
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", { ... });
  console.log(`${formattedTime} [${source}] ${message}`);
}
```

A tiny logging utility. Exported so `routes.ts` and other files can import and use it. Output goes to the terminal where you ran `npm run dev`.

```typescript
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      log(logLine);
    }
  });

  next();
});
```

**Request logging middleware.** This intercepts every request to an `/api` route and logs: the HTTP method, path, status code, duration, and the JSON response body.

The trick of replacing `res.json` with a wrapper function is called "monkey-patching." It intercepts the response to capture its content before it is sent — similar to wrapping a method in a Java proxy or a C function pointer swap.

`next()` is critical: it hands control to the next middleware in the chain. Forgetting to call `next()` would leave every request hanging forever (no response sent).

```typescript
(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    console.error("Internal Server Error:", err);
    if (res.headersSent) {
      return next(err);
    }
    return res.status(status).json({ message });
  });
```

An immediately-invoked async function expression — `(async () => { ... })()` — is the pattern for using `await` at the top level in older Node.js versions. It is equivalent to `main()` inside an `async` Java method.

`registerRoutes` attaches all API endpoint handlers (defined in `routes.ts`).

The four-argument middleware `(err, req, res, next)` is Express's **error handler**. If any middleware calls `next(err)` or a route handler `throw`s an error, Express calls this function. It sends a JSON error response to the client. The Express convention of exactly four parameters is how Express identifies error-handling middleware — similar to a catch block.

```typescript
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }
```

**Environment branching.** `process.env.NODE_ENV` is the equivalent of a compile-time flag or environment variable.

- **Development:** `setupVite` embeds the Vite dev server inside Express. Client `.tsx` files are compiled on the fly. When you edit a component, the browser updates without a reload.
- **Production:** `serveStatic` serves the pre-built files from `dist/public/` as static assets (like Apache `mod_static`).

Dynamic import (`await import("./vite")`) avoids loading Vite in production. It is like a conditional `dlopen()` — the module is only loaded when needed.

```typescript
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen({ port, host: "0.0.0.0" }, () => {
    log(`serving on port ${port}`);
  });
})();
```

Bind the server to a port and start listening. `"0.0.0.0"` means accept connections on all network interfaces. The callback fires when the port is successfully bound — equivalent to the `listen()` + `accept()` loop in a C socket program.

### 5.2 How the API Works (server/routes.ts)

This file has one exported function (`registerRoutes`) that attaches a single HTTP GET endpoint.

#### The OHLCVRow Type

```typescript
interface OHLCVRow {
  date: string;   // "2024-01-15"
  open: number;   // price at market open
  high: number;   // highest price that day
  low: number;    // lowest price that day
  close: number;  // price at market close
  volume: number; // number of shares traded
}
```

OHLCV stands for Open, High, Low, Close, Volume. This is the standard candlestick data format for financial time series. Think of it as a `struct` or record.

#### fetchJSON — Raw HTTPS Without a Library

```typescript
function fetchJSON(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { "User-Agent": "Mozilla/5.0 ..." } }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));   // streaming: append each chunk
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));                 // parse complete body as JSON
        } catch {
          reject(new Error(`Invalid JSON: ${data.substring(0, 200)}`));
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error("Yahoo Finance request timed out"));
    });
  });
}
```

Node's built-in `https.get()` is a streaming API — the response body arrives in chunks (like reading from a socket in C with a loop). The `data` event fires for each chunk; `end` fires when the stream is complete.

This is wrapped in a `Promise` to convert the callback-based API into the `async/await` style. A `Promise` is like a `Future<T>` in Java — a value that will be available later. `resolve(value)` is like calling `future.complete(value)`.

The `User-Agent` header impersonates a real browser. Yahoo Finance rejects requests without it.

#### fetchOHLCVForSymbol — Yahoo Finance Parsing

```typescript
async function fetchOHLCVForSymbol(symbol: string): Promise<OHLCVRow[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol.toUpperCase()
  )}?range=2y&interval=1d`;

  const json = await fetchJSON(url);

  const result = json?.chart?.result?.[0];   // ?. is "optional chaining" — safe null deref
  if (!result) {
    const error = json?.chart?.error?.description || "Unknown symbol or no data";
    throw new Error(error);
  }

  const timestamps: number[] = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  ...

  for (let i = 0; i < timestamps.length; i++) {
    const o = opens[i];
    if (o == null || ...) continue;   // skip holidays and missing data

    const d = new Date(timestamps[i] * 1000);  // Unix epoch seconds → JS Date
    rows.push({
      date: d.toISOString().split("T")[0],     // "2024-01-15T00:00:00Z" → "2024-01-15"
      open: +o.toFixed(2),                     // round to 2 decimals
      ...
    });
  }
  return rows;
}
```

`?.` is TypeScript's **optional chaining** operator — it short-circuits to `undefined` if any link in the chain is `null` or `undefined`. This is equivalent to `if (json != null && json.chart != null && ...)` in Java, but much more concise.

The template literal `` `Hello ${name}` `` is JavaScript's equivalent of `String.format("Hello %s", name)` in Java or `sprintf()` in C.

#### generateMockOHLCV — Deterministic Random Number Generator

```typescript
function generateMockOHLCV(symbol: string, days: number = 400): OHLCVRow[] {
  let seed = 0;
  for (let i = 0; i < symbol.length; i++)
    seed += symbol.charCodeAt(i) * (i + 1);

  const rng = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;  // LCG formula
    return seed / 0x7fffffff;
  };
  ...
}
```

When Yahoo Finance is unavailable (network blocked, rate limited, or offline), the server falls back to generated mock data. The seed is derived from the stock symbol name, so the same symbol always produces the same data — deterministic and reproducible, like `srand(hash(symbol))` in C.

The RNG is a **Linear Congruential Generator** — the classic formula `seed = (a * seed + c) mod m`. The constants `1103515245` and `12345` are the same ones used in glibc's `rand()`. This ensures consistent data for offline development.

#### The Route Handler

```typescript
export function registerRoutes(server: Server, app: Express) {
  app.get("/api/ohlcv", async (req, res) => {
    try {
      // 1. Parse and validate query parameters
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
      ...
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Internal server error" });
    }
  });
}
```

`app.get(path, handler)` registers a GET handler. When the browser navigates to `/api/ohlcv?symbols=AAPL,NVDA`, Express calls this function.

`req.query.symbols` reads the URL query parameter `symbols`. For the URL `/api/ohlcv?symbols=AAPL,NVDA` this gives the string `"AAPL,NVDA"`.

The regex `/^[A-Z.\-]{1,10}$/` validates each symbol: only uppercase letters, dots, and hyphens, between 1 and 10 characters long. This prevents injection attacks. `.slice(0, 5)` enforces a maximum of 5 symbols.

```typescript
      for (const symbol of symbols) {
        try {
          const data = await fetchOHLCVForSymbol(symbol);
          result[symbol] = data;
        } catch (err: any) {
          console.error(`Yahoo Finance error for ${symbol}:`, err?.message);
          result[symbol] = generateMockOHLCV(symbol);     // fallback
          errors.push(`${symbol}: Yahoo Finance unavailable, using simulated data`);
          source = "mixed";
        }
      }
```

Each symbol is fetched independently. If Yahoo Finance fails for one symbol, that symbol falls back to mock data but other symbols are still attempted from the live source. The `source` field in the response tells the client whether the data is `"yahoo"`, `"mock"`, or `"mixed"`.

```typescript
      res.json({
        data: result,
        source,
        errors: errors.length > 0 ? errors : undefined,
        fetchedAt: new Date().toISOString(),
      });
```

`res.json(obj)` serializes `obj` to JSON and sends it as the HTTP response body with `Content-Type: application/json`. This is the equivalent of `printf`-ing a JSON string and sending it over a socket, but Express handles all the HTTP framing.

### 5.3 How the Frontend Works (client/src/pages/Terminal.tsx)

#### What is a React Component?

A React component is a **function that returns JSX** (HTML-like markup). React calls this function whenever it needs to render or re-render the component.

```typescript
// A simple component — a function that returns JSX
function SignalBadge({ signal, large }: { signal: Signal; large?: boolean }) {
  return (
    <span style={{
      color: SIGNAL_COLORS[signal],
      background: SIGNAL_BG[signal],
      fontSize: large ? 11 : 9,
    }}>
      {signal}
    </span>
  );
}
```

JSX looks like HTML but it is TypeScript. `{signal}` inside JSX is a JavaScript expression — like a template substitution. `style={{...}}` is a JavaScript object (hence two curly braces: outer for JSX expression, inner for object literal).

**Analogy:** Think of a React component as a template function: `string render(Signal signal, bool large)`. React calls it, gets markup back, and updates the DOM.

#### State: useState

```typescript
export default function Terminal() {
  const [inputValue, setInputValue] = useState("");
  const [analyses, setAnalyses] = useState<StockAnalysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [clock, setClock] = useState(new Date());
  const [error, setError] = useState<string | null>(null);
  ...
```

`useState` is a **Hook** — a special React function that associates state with a component instance. The return is a tuple: `[currentValue, setterFunction]`.

**Analogy:** State variables are like class member fields in Java or instance variables in C++, except:
- You **never mutate them directly** (`inputValue = "AAPL"` is wrong)
- You always use the setter: `setInputValue("AAPL")`
- When you call the setter, React schedules a re-render of the component with the new value

```typescript
// WRONG (mutates state directly — React won't know to re-render):
inputValue = "AAPL";

// CORRECT (React sees the change and re-renders):
setInputValue("AAPL");
```

#### Side Effects: useEffect

```typescript
useEffect(() => {
  const t = setInterval(() => setClock(new Date()), 1000);
  return () => clearInterval(t);
}, []);
```

`useEffect` runs code that has "side effects" — things outside the render cycle, like timers, subscriptions, or DOM manipulation.

The structure is:
```typescript
useEffect(() => {
  // setup code (runs after component mounts)
  // ...
  return () => {
    // cleanup code (runs before component unmounts)
  };
}, [dependencies]);  // empty array = run once on mount, like a constructor
```

The returned cleanup function (`() => clearInterval(t)`) prevents memory leaks by stopping the timer when the component is removed from the page. **Analogy:** This is like a destructor in C++.

The dependency array `[]` means "run this effect only once when the component mounts." If you listed a variable like `[symbol]`, the effect would re-run every time `symbol` changes.

#### Memoized Callbacks: useCallback

```typescript
const doAnalysis = useCallback(async (syms: string[]) => {
  setError(null);
  setLoading(true);
  try {
    const response = await apiRequest("GET", `/api/ohlcv?symbols=${encodeURIComponent(syms.join(","))}`);
    const json = await response.json();
    ...
    setAnalyses(results);
  } catch (err: any) {
    setError(err?.message || "Failed to fetch market data");
  } finally {
    setLoading(false);
  }
}, []);
```

`useCallback` memoizes a function so it is not recreated on every render. **Analogy:** A static function pointer that only changes when its dependencies change.

Inside `doAnalysis`:
1. `setLoading(true)` — triggers a re-render showing a spinner
2. `await apiRequest(...)` — sends an HTTP GET to the server (suspends here while waiting)
3. `await response.json()` — parses the response body as JSON (suspends again)
4. `computeAllIndicators(data)` — runs all 50 indicator calculations
5. `setAnalyses(results)` — triggers a re-render showing the results
6. `setLoading(false)` — removes the spinner

The `finally` block always runs, whether `try` succeeded or `catch` ran. Same semantics as Java's `try/finally`.

#### Event Handlers

```typescript
<input
  value={inputValue}
  onChange={e => setInputValue(e.target.value)}
  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleRun(); } }}
  placeholder="GOOGL, NVDA, MSFT..."
/>
```

`onChange` fires on every keystroke. `e.target.value` is the current text in the input field. Calling `setInputValue(e.target.value)` stores it in state and re-renders the component with the new value.

`onKeyDown` fires when any key is pressed. Checking `e.key === "Enter"` triggers `handleRun()` when the user presses Enter. `e.preventDefault()` stops the browser's default form submission behaviour.

**Analogy:** These are event listener callbacks, like `SDL_PollEvent()` in C or `ActionListener` in Java Swing.

#### Conditional Rendering

```typescript
{analyses.length === 0 && !loading ? (
  <div>... empty state UI ...</div>
) : (
  <div>... results UI ...</div>
)}
```

The `condition ? trueJSX : falseJSX` ternary inside JSX renders different markup based on state. React evaluates the condition on every render and shows only the matching branch. **Analogy:** An if/else that returns different HTML strings.

`&&` short-circuit rendering is another common pattern:

```typescript
{error && (
  <div style={{ color: "#ff1744" }}>ERROR: {error}</div>
)}
```

If `error` is `null` or empty string (falsy), nothing is rendered. If `error` is a non-empty string (truthy), the error `<div>` is rendered.

#### CSS-in-JS: Inline Styles and the Bloomberg Theme

Rather than separate `.css` files, all styles in `Terminal.tsx` are written as JavaScript objects in the `style` prop:

```typescript
<div style={{
  background: "#0a0e14",   // navy/black background — Bloomberg terminal dark
  color: "#c8d0d8",        // light grey text
  fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
}}>
```

The Bloomberg colour palette used throughout:

| Variable | Hex | Usage |
|---|---|---|
| Background | `#0a0e14` | Main app background |
| Panel background | `#0f1419` | Indicator cards |
| Header background | `#141a22` | Top bar |
| Border colour | `#2a3a4e` | All dividing lines |
| Amber accent | `#ff9800` | Ticker symbols, buttons, logo — the "Bloomberg orange" |
| Buy (green) | `#00e676` | Positive signals, price increases |
| Sell (red) | `#ff1744` | Negative signals, price decreases |
| Neutral (yellow) | `#ffd740` | Neutral signals |
| Dim text | `#5a6a7a` | Secondary labels, metadata |

#### Sub-Components

`Terminal.tsx` defines four small components used inside the main render:

**SignalBadge** — renders a colour-coded badge for STRONG BUY / BUY / NEUTRAL / SELL / STRONG SELL:

```typescript
function SignalBadge({ signal, large }: { signal: Signal; large?: boolean }) {
  return (
    <span style={{
      color: SIGNAL_COLORS[signal],
      background: SIGNAL_BG[signal],
      border: `1px solid ${SIGNAL_COLORS[signal]}40`,  // 40 = 25% alpha in hex
      ...
    }}>
      {signal}
    </span>
  );
}
```

**TrendArrow** — renders ▲ ▼ ◆ based on trend direction:

```typescript
function TrendArrow({ trend }: { trend: "up" | "down" | "flat" }) {
  if (trend === "up")   return <span style={{ color: "#00e676" }}>▲</span>;
  if (trend === "down") return <span style={{ color: "#ff1744" }}>▼</span>;
  return <span style={{ color: "#5a6a7a" }}>◆</span>;
}
```

**CategoryTag** — colour-coded label for the indicator category (Momentum, Trend, etc.):

```typescript
function CategoryTag({ category }: { category: string }) {
  const colors: Record<string, string> = {
    Momentum: "#00e5ff", Trend: "#ff9800", Volatility: "#e040fb",
    Volume: "#448aff", "Moving Avg": "#00e676",
  };
  ...
}
```

**IndicatorPanel** — one card per indicator, showing values for all requested symbols:

```typescript
function IndicatorPanel({ indicator, analyses, index }: {
  indicator: IndicatorResult; analyses: StockAnalysis[]; index: number;
}) {
  return (
    <div style={{ background: "#0f1419", border: "1px solid #1e2836", ... }}>
      {/* Header row: indicator number + short name + category tag */}
      {/* Full name row */}
      {/* One row per stock symbol */}
      {analyses.map(a => {
        const ind = a.indicators.find(i => i.id === indicator.id);
        return (
          <div key={a.symbol}>
            <span>{a.symbol}</span>
            <span>{ind.value}</span>
            <TrendArrow trend={ind.trend} />
            <SignalBadge signal={ind.signal} />
          </div>
        );
      })}
    </div>
  );
}
```

The `key={a.symbol}` prop is required whenever you render a list with `.map()`. React uses it to efficiently track which list items changed. Always use a stable unique identifier (not the array index).

### 5.4 How Indicators Work (client/src/lib/indicators.ts)

This file is pure computation — no React, no HTTP, no DOM. It takes OHLCV data and returns an array of `IndicatorResult` objects.

#### The OHLCV Type

```typescript
export interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
```

Same shape as the server's `OHLCVRow`. An array of these is a time series of daily price data, sorted oldest-to-newest.

#### Helper Functions

**SMA (Simple Moving Average):**

```typescript
function sma(data: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) { result.push(NaN); continue; }  // not enough data yet
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j];
    result.push(sum / period);
  }
  return result;
}
```

Returns an array the same length as `data`. Positions before `period - 1` get `NaN` (not a number) because there are not enough prior data points. This is like filling a ring buffer — the first `period-1` outputs are undefined.

**EMA (Exponential Moving Average):**

```typescript
function ema(data: number[], period: number): number[] {
  const result: number[] = [];
  const k = 2 / (period + 1);   // smoothing factor
  let prev = NaN;
  for (let i = 0; i < data.length; i++) {
    if (isNaN(prev)) {
      // Bootstrap: first EMA value is the SMA of the first `period` values
      if (i < period - 1) { result.push(NaN); continue; }
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += data[j];
      prev = sum / period;
      result.push(prev);
    } else {
      prev = data[i] * k + prev * (1 - k);  // EMA formula: new = price * k + prev * (1-k)
      result.push(prev);
    }
  }
  return result;
}
```

EMA gives more weight to recent prices. The smoothing factor `k = 2/(period+1)` means a 14-period EMA weights today's price at about 13.3% and prior EMA at 86.7%.

**WMA (Weighted Moving Average):**

```typescript
function wma(data: number[], period: number): number[] {
  const denom = (period * (period + 1)) / 2;   // triangular number: 1+2+...+period
  for (let i ...) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - period + 1 + j] * (j + 1);  // weight = position (1, 2, ..., period)
    }
    result.push(sum / denom);
  }
}
```

Most recent data point gets weight `period`, second-most-recent gets `period-1`, etc. The denominator is the sum of weights: `1 + 2 + ... + period = period*(period+1)/2`.

#### The Main computeAllIndicators Function

```typescript
export function computeAllIndicators(data: OHLCV[]): IndicatorResult[] {
  if (!data || data.length < 50) {
    console.warn('Insufficient data for indicators:', data?.length);
    return [];
  }

  // Extract arrays from the OHLCV structs
  const closes  = data.map(d => d.close);
  const highs   = data.map(d => d.high);
  const lows    = data.map(d => d.low);
  const volumes = data.map(d => d.volume);
  const n       = closes.length;

  // Pre-compute shared inputs to avoid redundant work
  const sma20  = sma(closes, 20);
  const ema12  = ema(closes, 12);
  const ema26  = ema(closes, 26);
  const atr14  = ema(trueRange(highs, lows, closes), 14);
  const price  = closes[n - 1];  // most recent close price
  ...
```

Pre-computing shared values (like `sma20`, `ema12`) avoids recalculating them for every indicator that needs them. **Analogy:** Caching expensive computations in local variables at the start of a function.

#### The IIFE Pattern for Each Indicator

Each of the 50 indicators is wrapped in an Immediately Invoked Function Expression (IIFE):

```typescript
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

  const signal: Signal =
    rsi > 70 ? "SELL" :
    rsi < 30 ? "BUY"  :
    "NEUTRAL";

  results.push({
    id: "rsi",
    name: "Relative Strength Index",
    shortName: "RSI(14)",
    category: "Momentum",
    value: formatNum(rsi),
    signal,
    trend: rsi > 50 ? "up" : rsi < 50 ? "down" : "flat",
  });
})();
} catch(e) { /* indicator error — skip this one, continue with others */ }
```

**Why IIFEs?** The `(() => { ... })()` syntax creates a new scope for each indicator's local variables (`period`, `avgGain`, etc.), preventing name collisions between the 50 indicators. It is equivalent to putting each indicator's logic in a separate helper function, but without the boilerplate.

**Why try/catch?** If any indicator throws (bad data, edge case), it is silently skipped. The remaining 49 indicators still compute normally. Defensive programming for a financial data app.

**The IndicatorResult structure pushed to results:**

```typescript
{
  id: "rsi",             // machine identifier for React key prop
  name: "Relative Strength Index",   // full display name
  shortName: "RSI(14)",  // abbreviated display name
  category: "Momentum",  // for the category filter bar
  value: "67.50",        // formatted string for display
  signal: "NEUTRAL",     // the buy/sell/neutral judgment
  trend: "up",           // direction arrow
  details: "...",        // optional extra info (optional field)
}
```

#### The Signal Synthesis Function

```typescript
export function synthesizeSignal(indicators: IndicatorResult[]) {
  let buyScore = 0, sellScore = 0, neutralCount = 0;

  for (const ind of indicators) {
    switch (ind.signal) {
      case "STRONG BUY":  buyScore  += 2; break;
      case "BUY":         buyScore  += 1; break;
      case "STRONG SELL": sellScore += 2; break;
      case "SELL":        sellScore += 1; break;
      default:            neutralCount++; break;
    }
  }

  const total  = buyScore + sellScore + neutralCount;
  const buyPct  = buyScore  / total;
  const sellPct = sellScore / total;

  let signal: Signal;
  if      (buyPct  > 0.6)                    signal = "STRONG BUY";
  else if (buyPct  > 0.4 && buyPct > sellPct) signal = "BUY";
  else if (sellPct > 0.6)                    signal = "STRONG SELL";
  else if (sellPct > 0.4 && sellPct > buyPct) signal = "SELL";
  else                                        signal = "NEUTRAL";

  return { signal, buyCount: buyScore, sellCount: sellScore, neutralCount };
}
```

Weighted vote counting: each STRONG signal counts double. If more than 60% of the weighted votes are "buy", the overall signal is STRONG BUY. This is a simple majority-vote classifier.

---

## 6. How to Add a New Feature

### Adding a 51st Technical Indicator

The indicator grid in `Terminal.tsx` is entirely data-driven — it renders whatever is in the `results` array returned by `computeAllIndicators`. Adding a new indicator requires only editing `indicators.ts`:

**Step 1.** Open `client/src/lib/indicators.ts`.

**Step 2.** Add your indicator as a new IIFE block after indicator 50, following the exact same pattern:

```typescript
try { // ── 51. My New Indicator ──
(() => {
  // Your computation here
  const value = closes[n - 1] / closes[n - 20];  // example: price ratio

  const signal: Signal = value > 1.05 ? "BUY" : value < 0.95 ? "SELL" : "NEUTRAL";

  results.push({
    id: "mynew",
    name: "My New Indicator",
    shortName: "MNI(20)",
    category: "Momentum",  // one of: "Momentum", "Trend", "Volatility", "Volume", "Moving Avg"
    value: formatNum(value, 4),
    signal,
    trend: value > 1 ? "up" : "down",
    details: `Optional extra info here`,
  });
})();
} catch(e) { /* indicator error */ }
```

**Step 3.** Save the file. The browser updates instantly (HMR). Your new indicator appears in all panels for all symbols.

The category filter bar auto-counts indicators per category, so your new indicator is automatically included in the count.

### Adding a New API Endpoint

**Step 1.** Open `server/routes.ts`.

**Step 2.** Add a new route inside `registerRoutes`, after the existing `app.get("/api/ohlcv", ...)` handler:

```typescript
export function registerRoutes(server: Server, app: Express) {
  // ... existing /api/ohlcv handler ...

  // New endpoint: GET /api/health
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });
}
```

**Step 3.** Call it from the client using `apiRequest` (defined in `client/src/lib/queryClient.ts`):

```typescript
import { apiRequest } from "../lib/queryClient";

const response = await apiRequest("GET", "/api/health");
const json = await response.json();
console.log(json.status);  // "ok"
```

The Express server automatically routes `/api/health` to your new handler. The Vite dev server proxies all other requests to React.

### Adding a New Page

**Step 1.** Create `client/src/pages/Settings.tsx`:

```typescript
export default function Settings() {
  return (
    <div style={{ background: "#0a0e14", color: "#c8d0d8", padding: 20 }}>
      <h1 style={{ color: "#ff9800" }}>SETTINGS</h1>
    </div>
  );
}
```

**Step 2.** Register the route in `client/src/App.tsx`:

```typescript
import Settings from "./pages/Settings";

function App() {
  return (
    <Router hook={useHashLocation}>
      <Route path="/" component={Terminal} />
      <Route path="/settings" component={Settings} />
    </Router>
  );
}
```

Navigate to `http://localhost:5000/#/settings` to see it. The `#` prefix is "hash routing" — it lets React handle routing entirely in the browser without server involvement.

---

## 7. How to Debug

### Browser DevTools (F12)

Press **F12** (or right-click → Inspect) in Chrome or Edge. This is your primary debugging tool for client-side code.

**Console tab:**
- Shows all `console.log`, `console.error`, `console.warn` output from React components
- TypeScript errors appear here at runtime
- Exceptions show with clickable stack traces
- You can type JavaScript directly into the console to inspect variables

**Network tab:**
- Shows every HTTP request the browser makes
- Click on `/api/ohlcv?symbols=AAPL` to see:
  - Request headers (what the browser sent)
  - Response headers (what the server returned)
  - Response body (the JSON data)
  - Timing (how long the server took)
- If you see a red request, click it to read the error message

**Sources tab:**
- Browse and search through all loaded JavaScript/TypeScript files
- Click on a line number to set a breakpoint
- When execution hits the breakpoint, the browser pauses and you can:
  - Inspect all variables in scope
  - Step through code line by line (`F10` step over, `F11` step into)
  - View the call stack
  - Evaluate expressions in the Console while paused

**Elements tab:**
- Inspect the live DOM (HTML structure)
- Hover over elements to highlight them in the browser
- See computed CSS styles

### Server-Side Debugging

Add `console.log` calls in server files. Output appears in the terminal where you ran `npm run dev`:

```typescript
// In server/routes.ts:
app.get("/api/ohlcv", async (req, res) => {
  console.log("Received symbols:", req.query.symbols);
  // ...
  console.log("Fetched data rows:", data.length);
});
```

For deeper debugging, run the server with Node.js's inspector:

```bash
node --inspect -r tsx/esm server/index.ts
```

Then open `chrome://inspect` in Chrome and click "inspect" to attach the Chrome DevTools debugger to the Node.js process. You get the same breakpoint experience as for client code.

### React DevTools

Install the **React Developer Tools** browser extension (available for Chrome and Firefox). It adds a "Components" tab to DevTools:

- Browse the React component tree
- Inspect props and state of any component
- See which components re-rendered and why (Profiler tab)

### Common Debugging Scenarios

**"My API call returns 404":**
1. Check the Network tab — is the request going to the right URL?
2. Check that the route is registered in `routes.ts`
3. Check that the method (GET/POST) matches

**"My indicator shows N/A":**
1. Check the browser Console for warnings from `computeAllIndicators`
2. Verify the data array has enough rows (`data.length < 50` causes early return)
3. Add `console.log` inside the failing indicator's try block

**"State is not updating":**
1. Confirm you are calling the setter (`setAnalyses(...)`) not mutating directly
2. Check that you are not in a stale closure (if using `useCallback`, check its dependency array)

---

## 8. Common Gotchas for Traditional Developers

### 1. No Compilation Step in Development

In C/C++/Java you must compile before running. In this project, `npm run dev` directly runs the TypeScript source via `tsx`. Errors appear as messages in the terminal or browser overlay — not as a build failure that prevents startup.

TypeScript errors are **warnings in dev** — the server and browser still run even with type errors. Use `npm run check` to enforce a clean type-check gate.

### 2. State is Immutable — Never Mutate

```typescript
// WRONG — React does not detect this change:
analyses.push(newAnalysis);

// CORRECT — create a new array:
setAnalyses([...analyses, newAnalysis]);

// WRONG — mutating an object in state:
analyses[0].price = 200;

// CORRECT — create a new object:
setAnalyses(analyses.map(a =>
  a.symbol === "AAPL" ? { ...a, price: 200 } : a
));
```

React detects changes by reference equality (`===`). Mutating an existing object does not change its reference, so React does not re-render. Always create new arrays and objects.

The spread operator `{ ...obj, key: newValue }` creates a shallow copy of an object with one field changed. `[...arr, newItem]` creates a new array with an item appended.

### 3. Async/Await is Not Multi-Threaded

```typescript
// This does NOT run in parallel threads:
const a = await fetchA();
const b = await fetchB();  // waits for fetchA to finish first

// This runs concurrently (using Promise.all):
const [a, b] = await Promise.all([fetchA(), fetchB()]);
```

`await` suspends the current function and yields to the event loop. Other code can run during that suspension (other requests, timers). But there is only one thread — no race conditions on shared variables, but you must not do heavy CPU work without breaking it up.

### 4. Variable Scoping with let/const

```javascript
// var (legacy — avoid it, it has function scope, not block scope):
for (var i = 0; i < 3; i++) { setTimeout(() => console.log(i), 0); }
// Prints: 3 3 3 (all see the same i)

// let (block scope — works like C):
for (let i = 0; i < 3; i++) { setTimeout(() => console.log(i), 0); }
// Prints: 0 1 2 (each iteration captures its own i)
```

Always use `const` for values that will not be reassigned, and `let` for values that will. Never use `var`.

### 5. Imports are Statically Analysed — Tree Shaking

```typescript
import { computeAllIndicators } from "../lib/indicators";
// Only computeAllIndicators is bundled — unused exports are "tree-shaken" out
```

Vite analyses imports at build time and removes exported functions that are never imported anywhere. This reduces bundle size. This is why you should prefer named exports over default exports for utility libraries.

### 6. CSS Behaviour Differences

Inline styles in React take JavaScript property names, not CSS property names:

```typescript
// CSS:           background-color: red; font-size: 12px;
// React style:   backgroundColor: "red", fontSize: 12

style={{ backgroundColor: "red", fontSize: 12 }}
// camelCase, no units needed for pixel values
```

Numbers without units are assumed to be pixels. Percentages and other units require strings: `{ width: "50%" }`.

### 7. cross-env is Required for Windows

The npm scripts use `cross-env`:

```json
"dev": "cross-env NODE_ENV=development tsx server/index.ts"
```

On Unix/macOS you can write `NODE_ENV=development tsx ...` directly. On Windows, `NODE_ENV=development` is not valid shell syntax in npm scripts. `cross-env` is a cross-platform shim that makes it work on both.

### 8. The Event Loop Can Starve

All 50 indicator computations run synchronously in `computeAllIndicators`. For ~500 data points this is fast (milliseconds). But if you added much heavier computation (e.g. 10,000 data points × 100 indicators), it would block the main browser thread, freezing the UI.

For heavy computation, consider `setTimeout(..., 0)` to yield to the browser, or a Web Worker (a true background thread, but with no shared memory).

### 9. TypeScript's `as` Keyword is an Escape Hatch

```typescript
const symbolsParam = (req.query.symbols as string) || "";
```

`as string` is a type assertion — you are telling TypeScript "I know this is a string, trust me." It does not perform any runtime conversion. If `req.query.symbols` happens to be an array (e.g. `?symbols=A&symbols=B`), you would get a runtime error. Use it sparingly.

### 10. Optional Chaining vs Nullish Coalescing

```typescript
// ?. — optional chaining: short-circuit to undefined if any step is null/undefined
const error = json?.chart?.error?.description;
// Equivalent to: json != null && json.chart != null && json.chart.error != null
//                ? json.chart.error.description : undefined

// ?? — nullish coalescing: use right side only if left side is null or undefined
const message = error ?? "Unknown error";
// Different from ||: 0 and "" are NOT treated as fallback with ??
// With ||: 0 || "default" → "default"  (0 is falsy)
// With ??: 0 ?? "default" → 0          (0 is not null/undefined)
```

---

## 9. Testing Strategy

### Type Checking (Built In)

```bash
npm run check
```

Runs `tsc` across all files. Catches:
- Wrong argument types
- Missing properties
- Null pointer dereferences (TypeScript strict mode is enabled)
- Undefined variable references

This is the minimum bar before committing changes.

### Manual Testing in the Browser

The fastest workflow for verifying changes:

1. Start `npm run dev`
2. Open `http://localhost:5000` in the browser and DevTools
3. Make a change, save the file
4. HMR updates the browser instantly (for client changes)
5. Observe the result; check the Console for errors

For API changes:
1. Open DevTools → Network tab
2. Enter a symbol and click ANALYZE
3. Click the `/api/ohlcv` request to inspect request/response

### No Automated Test Framework (Yet)

This project does not have a test runner configured. The logical choices to add would be:

- **Vitest** — runs in the same Vite environment, supports TypeScript natively. Ideal for testing `indicators.ts` (pure functions are easy to unit-test).
- **Playwright** or **Cypress** — end-to-end browser tests that simulate user interactions.

To add Vitest for unit-testing indicators:

```bash
npm install --save-dev vitest
```

Create `client/src/lib/indicators.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { computeAllIndicators } from "./indicators";

describe("computeAllIndicators", () => {
  it("returns empty array for insufficient data", () => {
    const result = computeAllIndicators([]);
    expect(result).toEqual([]);
  });

  it("returns 50 indicators for valid data", () => {
    const mockData = Array.from({ length: 300 }, (_, i) => ({
      date: `2024-01-${String(i % 28 + 1).padStart(2, "0")}`,
      open: 100, high: 105, low: 95, close: 102, volume: 1000000,
    }));
    const result = computeAllIndicators(mockData);
    expect(result.length).toBe(50);
  });
});
```

Add to `package.json`:

```json
"scripts": {
  "test": "vitest"
}
```

Run: `npm run test`.

---

## 10. Production Deployment

### Building for Production

```bash
npm run build
```

Under the hood this runs `script/build.ts`, which:

1. **Deletes** the `dist/` folder (`rm -rf dist/`)
2. **Builds the client** with Vite:
   - Compiles all `client/src/**/*.tsx` files
   - Bundles React and all imports into optimised JavaScript
   - Outputs to `dist/public/` (HTML, JS, CSS)
   - Tree-shakes unused code
   - Minifies everything
3. **Builds the server** with esbuild:
   - Compiles `server/index.ts` and all its imports
   - Outputs a single file: `dist/index.cjs` (CommonJS format)
   - Minifies the output
   - Bundles key dependencies (like Express) into the single file
   - Leaves platform-specific packages (like `bufferutil`) as external

The `dist/` folder is self-contained — it has everything needed to run.

### Running in Production

```bash
npm run start
```

This runs: `cross-env NODE_ENV=production node dist/index.cjs`

The server:
1. Detects `NODE_ENV === "production"`
2. Calls `serveStatic(app)` which serves `dist/public/` as static files
3. Listens on port 5000 (or `process.env.PORT`)

Open `http://localhost:5000` and the production build runs.

### Deployment Checklist

- No database required — all data comes from Yahoo Finance at request time
- No environment variables required — `PORT` is optional (defaults to 5000)
- No API keys — Yahoo Finance's `/v8/finance/chart/` endpoint is free and unauthenticated
- Minimum: Node.js v18 on the host machine

### Hosting Options

Any Node.js hosting works:

| Platform | How to deploy |
|---|---|
| **Railway** | Connect GitHub repo; it auto-detects Node.js and runs `npm run build` then `npm run start` |
| **Render** | Same — set build command to `npm run build`, start command to `npm run start` |
| **Heroku** | `git push heroku main`; it reads the `scripts.start` from `package.json` |
| **VPS (Ubuntu)** | `git clone`, `npm install`, `npm run build`, then run with `pm2 start dist/index.cjs` |
| **Docker** | Write a Dockerfile: `FROM node:20-alpine`, copy source, `RUN npm ci && npm run build`, `CMD ["node", "dist/index.cjs"]` |

### What Happens at Runtime (Production)

```
Browser → GET /            → Express → serve dist/public/index.html
Browser → GET /assets/*.js  → Express → serve dist/public/assets/...
Browser → POST /api/ohlcv   → Express → routes.ts handler → Yahoo Finance → JSON response
```

The same Node.js process serves both the static client files and the API. No separate nginx or Apache needed for simple deployments.

---

*This guide was written for the Bloomberg Terminal standalone app as of March 2026. The codebase structure described maps to the files in this repository.*
