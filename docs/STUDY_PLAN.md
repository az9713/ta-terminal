# Zero to Hero: Full-Stack Web Development Study Plan

## Using the Bloomberg Terminal App as Your Learning Laboratory

---

### Who This Is For

You know C, C++, or Java. You understand variables, loops, functions, classes, memory, and compilation. You want to learn full-stack web development — not toy examples, but a real application with a real server, real external API calls, real data processing, and a polished UI.

This repo is your classroom. Every concept in this plan maps directly to code you can open, read, run, and modify right here. No time limits are set. Read slowly. Experiment aggressively. Break things on purpose.

---

### How to Use This Plan

1. Work the modules in order. Each module builds on the last.
2. Do every exercise. Reading without building is slow learning.
3. When a concept confuses you, open the linked file. The answer is always in the code.
4. Use the checkpoints honestly. If you cannot answer the checkpoint questions, re-read the module before moving on.

---

## Module 0: The Big Picture (Start Here)

**Goal**: Understand what a full-stack web application is and how the pieces of this project fit together before touching a single line of code.

---

### Theory

#### What Is a Web Application?

A web application is a program split into two halves that communicate over a network:

- The **client** runs in the user's browser. It is responsible for displaying the UI and reacting to user input.
- The **server** runs on a machine (your laptop in development, a cloud VM in production). It is responsible for storing data, calling external services, and enforcing business rules.

The client and server talk to each other using **HTTP** — the same protocol your browser uses when you type a URL.

If you are coming from C/C++: think of the client as a GUI frontend process and the server as a backend daemon, communicating over a socket. The difference is that the "socket protocol" is standardized (HTTP/JSON) and the frontend language is JavaScript forced to run inside a browser sandbox.

If you are coming from Java: think of the server as a Spring Boot application and the client as a JavaFX app — except the client is delivered by the server over HTTP each time a user visits, and runs in a browser instead of a JVM.

#### How Does a Browser Work?

When you type `http://localhost:5000` into a browser:

1. The browser makes an HTTP GET request to `localhost:5000`.
2. The server responds with an HTML file.
3. The browser parses the HTML and finds `<script>` tags pointing to JavaScript files.
4. The browser makes additional HTTP requests to fetch those JavaScript files.
5. The browser executes the JavaScript. In this app, that JavaScript is a React application that builds and controls the entire UI.
6. From that point on, the page never fully reloads. The JavaScript makes additional HTTP requests in the background (to `/api/ohlcv`) to fetch data, then updates the visible DOM directly.

This pattern is called a **Single-Page Application (SPA)**.

#### What Is "Full-Stack"?

"Full-stack" means you work on all three layers:

| Layer | Technology | Location in This Repo |
|-------|------------|----------------------|
| Frontend (UI) | React + TypeScript | `client/` |
| Backend (Server) | Express + Node.js | `server/` |
| Shared types/contracts | TypeScript + Zod | `shared/` |

There is no database in this app. Data comes from Yahoo Finance's public API on every request.

---

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        BROWSER                              │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  React App  (client/src/)                           │   │
│  │                                                     │   │
│  │  Terminal.tsx          ← main UI component          │   │
│  │    └── doAnalysis()    ← fetches data, runs math    │   │
│  │    └── useState()      ← holds all app state        │   │
│  │                                                     │   │
│  │  indicators.ts         ← 50 financial formulas      │   │
│  │    └── computeAllIndicators()                       │   │
│  │    └── synthesizeSignal()                           │   │
│  └──────────────────┬──────────────────────────────────┘   │
└─────────────────────│───────────────────────────────────────┘
                      │  HTTP GET /api/ohlcv?symbols=AAPL
                      │  (JSON response: ~500 rows of price data)
┌─────────────────────▼───────────────────────────────────────┐
│                   EXPRESS SERVER  (server/)                  │
│                                                             │
│  index.ts          ← app setup, middleware, port 5000       │
│  routes.ts         ← GET /api/ohlcv handler                 │
│    └── fetchOHLCVForSymbol()   ← calls Yahoo Finance        │
│    └── generateMockOHLCV()     ← fallback if Yahoo fails    │
│  static.ts         ← serves React app files in production   │
│  vite.ts           ← hot-reload proxy in development        │
└──────────────────────────────┬──────────────────────────────┘
                               │  HTTPS GET (free, no API key)
                               │
┌──────────────────────────────▼──────────────────────────────┐
│             YAHOO FINANCE  (external)                        │
│  query1.finance.yahoo.com/v8/finance/chart/AAPL?range=2y    │
│  Returns ~500 rows of Open/High/Low/Close/Volume data        │
└─────────────────────────────────────────────────────────────┘
```

---

### Code Walk-Through

Open these files and just read them — do not worry about understanding every line yet:

1. `shared/schema.ts` — The data contracts. Notice `OHLCVData` (one day of price data) and `IndicatorResult` (output of one indicator). These types are shared between client and server.

2. `server/index.ts` — The server entry point. About 100 lines. It creates an Express app, attaches middleware, registers routes, then starts listening on port 5000.

3. `server/routes.ts` — The single API endpoint. `GET /api/ohlcv` accepts a `symbols` query parameter, fetches data from Yahoo Finance, and returns JSON.

4. `client/src/main.tsx` — The client entry point. 9 lines. It mounts the React app into the `<div id="root">` in `index.html`.

5. `client/src/App.tsx` — The router. It maps the URL `#/` to the `Terminal` component.

6. `client/src/pages/Terminal.tsx` — The entire UI. All state, all event handlers, all rendering.

7. `client/src/lib/indicators.ts` — The financial math engine. All 50 indicators computed from raw price data.

---

### Hands-On Exercise

**Get the app running and trace a request end-to-end.**

```bash
# In your terminal:
cd C:\Users\simon\Downloads\bloomberg-terminal-standalone
npm install
npm run dev
```

Then open `http://localhost:5000` in your browser.

1. Type `AAPL` into the input box and press Enter (or click RUN).
2. Open your browser's Developer Tools (F12).
3. Click the **Network** tab.
4. In the filter box, type `ohlcv`.
5. Click RUN again in the app.
6. You will see a request appear: `GET /api/ohlcv?symbols=AAPL`.
7. Click on it. Examine:
   - The **Headers** tab: method, URL, status code (200).
   - The **Response** tab: the raw JSON returned by the server.
   - The **Timing** tab: how long the request took.

Now look at the response JSON. You will see:
- `data.AAPL`: an array of ~500 objects, each with `date`, `open`, `high`, `low`, `close`, `volume`.
- `source`: either `"yahoo"` (real data) or `"mock"` (simulated).
- `fetchedAt`: a timestamp.

This single JSON blob is everything the client needs. All 50 indicators are computed from this data, entirely in the browser.

---

### Checkpoint

Before moving to Module 1, you should be able to answer:

- What is the difference between the client and the server in this app?
- Which files live in `client/`, `server/`, and `shared/`?
- What URL does the React app call to get stock data?
- What does the server return in response to that call?
- What does OHLCV stand for?
- Where are the 50 technical indicators computed — client or server?

---

### Resources

- MDN: How the Web Works — https://developer.mozilla.org/en-US/docs/Learn/Getting_started_with_the_web/How_the_Web_works
- MDN: HTTP Overview — https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
- Wikipedia: Single-page application — https://en.wikipedia.org/wiki/Single-page_application

---

## Module 1: JavaScript & TypeScript Foundations

**Goal**: Read and write TypeScript code confidently. You already know how to program — this module maps JavaScript/TypeScript concepts to the C/C++/Java concepts you already know.

---

### Theory

#### JavaScript for Systems Programmers

JavaScript is dynamically typed. You do not declare the type of a variable — the runtime figures it out:

```javascript
// C: int x = 5;
let x = 5;

// C: const char* name = "Alice";
let name = "Alice";

// C: double arr[3] = {1.0, 2.0, 3.0};
let arr = [1.0, 2.0, 3.0];

// C: struct Point { int x; int y; };
//    Point p = {1, 2};
let p = { x: 1, y: 2 };
```

**Key differences from C/C++/Java:**

| Concept | C/C++/Java | JavaScript |
|---------|------------|------------|
| Types | Declared at compile time | Inferred at runtime |
| Null | `NULL`, `null` | `null` AND `undefined` (two different things) |
| Strings | `char*`, `String` | Primitive, immutable, template literals `` `Hello ${name}` `` |
| Arrays | Fixed size by default | Dynamic by default, `.push()`, `.pop()` |
| Objects | `struct` / class | Plain objects `{}` are just key-value maps |
| Functions | First-class only in C++ lambdas | First-class citizens: you can pass functions as arguments |
| `this` | Lexically scoped in C++ | Dynamically scoped in JS (notorious source of bugs) |
| Memory | Manual or GC | Garbage collected |

#### Arrow Functions (You Will See These Everywhere)

Arrow functions are shorthand for function expressions. You will see them constantly in this codebase:

```javascript
// Traditional function
function double(x) { return x * 2; }

// Arrow function — same thing
const double = (x) => x * 2;

// Multi-line arrow function
const compute = (x) => {
  const temp = x * 2;
  return temp + 1;
};

// In Terminal.tsx, line 82:
const doAnalysis = useCallback(async (syms: string[]) => {
  // ...
}, []);
```

#### Closures (Like C++ Lambdas With Captured Variables)

A closure is a function that "closes over" (captures) variables from its surrounding scope:

```javascript
function makeCounter() {
  let count = 0;           // this variable is captured
  return () => {
    count++;
    return count;
  };
}

const counter = makeCounter();
counter(); // returns 1
counter(); // returns 2
```

In C++: this is equivalent to a lambda capturing by value or reference. In Java: this is like an anonymous inner class accessing a `final` variable from the enclosing scope.

#### Async/Await (Like Java's Futures, But Readable)

JavaScript is single-threaded. It cannot block waiting for network responses. Instead, it uses **Promises** — objects that represent a future value:

```javascript
// This does NOT block. It returns a Promise immediately.
fetch("https://example.com/api")
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error(error));

// async/await is cleaner syntax for the same thing:
async function getData() {
  try {
    const response = await fetch("https://example.com/api");
    const data = await response.json();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}
```

`await` pauses execution of the current `async` function (not the whole thread) until the Promise resolves. The event loop continues processing other events meanwhile. Think of it like Java's `CompletableFuture.get()` but non-blocking.

You see `async/await` throughout `Terminal.tsx` and `server/routes.ts`.

#### TypeScript: Type Safety on Top of JavaScript

TypeScript is a superset of JavaScript. Every valid JavaScript file is valid TypeScript. TypeScript adds:

**Interfaces** (like C structs or Java interfaces):
```typescript
interface OHLCVData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
```

**Type aliases**:
```typescript
// Signal can only be one of these five string values
type Signal = "STRONG BUY" | "BUY" | "NEUTRAL" | "SELL" | "STRONG SELL";
```

**Generics** (like C++ templates or Java generics):
```typescript
// Record<K, V> is a built-in generic: an object whose keys are type K and values are type V
const signals: Record<string, Signal> = {};
// equivalent to: { [key: string]: Signal }
```

**Optional properties** (use `?`):
```typescript
interface IndicatorResult {
  value: string;
  details?: string;  // may or may not be present
}
```

**Type narrowing** (TypeScript's smart type inference):
```typescript
function process(val: string | null) {
  if (val === null) return;
  // TypeScript now knows val is string, not null
  console.log(val.toUpperCase());
}
```

TypeScript is compiled to plain JavaScript before running. In development, `tsx` does this on the fly. In production, `tsc` and `esbuild` handle it during the build step.

---

### Code Walk-Through

#### `shared/schema.ts` (All 34 lines)

This file defines the data contracts shared between client and server.

- **Lines 6-8**: `stockSymbolSchema` is a Zod validator. Zod is like a runtime type checker — it validates that incoming data actually matches the expected shape. This is used to validate the `symbols` query parameter.
- **Lines 12-19**: `OHLCVData` — one day of stock price data. Five numbers plus a date string. This is the atomic unit of data flowing through the entire system.
- **Lines 21-28**: `IndicatorResult` — what one indicator produces. `values` and `signals` are `Record<string, ...>` — objects keyed by stock symbol. This design supports comparing multiple symbols side-by-side.
- **Lines 30-33**: `StockData` — a symbol paired with its OHLCV array.

#### `client/src/lib/indicators.ts` (Lines 1-130)

- **Lines 6-26**: The `OHLCV` interface and `Signal` union type are redefined here. (They mirror `shared/schema.ts` but with a slightly different shape for client-side use.)
- **Lines 29-38**: `sma()` — Simple Moving Average. Pure math: take the last N numbers, compute their mean. Study this implementation carefully. It returns an array where the first `period - 1` elements are `NaN` (not enough data yet), then sliding window means.
- **Lines 40-57**: `ema()` — Exponential Moving Average. More complex: uses a multiplier `k = 2/(period+1)` so recent prices are weighted more heavily than older ones.
- **Lines 59-71**: `wma()` — Weighted Moving Average. Linearly weights prices: the most recent gets weight `period`, the one before gets `period-1`, etc.
- **Lines 73-85**: `stdDev()` — Standard deviation of a rolling window. Used by Bollinger Bands.
- **Lines 100-115**: `last()` and `prevValid()` — utility functions to find the last non-NaN value in an array. Needed because the first N elements of most indicator arrays are NaN.

---

### Hands-On Exercise

**Trace the OHLCV interface through the entire codebase.**

1. Open `shared/schema.ts`. Note the shape of `OHLCVData` (lines 12-19).
2. Open `server/routes.ts` line 6-12. The server defines its own identical `OHLCVRow` interface locally.
3. Open `server/routes.ts` lines 86-97. See how it builds an `OHLCVRow` from raw Yahoo Finance data.
4. Open `client/src/lib/indicators.ts` lines 6-13. The client defines `OHLCV` (same fields, slightly different name).
5. Open `client/src/pages/Terminal.tsx` lines 95-115. See `const ohlcvMap: Record<string, OHLCV[]> = json.data;` — the client receives the server's JSON and uses it directly.

Now do this: pick the `close` field. Trace it from:

```
Yahoo Finance raw JSON
  → server routes.ts (line 90: `close: +c.toFixed(2)`)
  → server JSON response
  → client Terminal.tsx (line 95: `const ohlcvMap`)
  → client indicators.ts (line 143: `const closes = data.map(d => d.close)`)
  → used in every indicator calculation
```

Write this trace in a comment at the top of `indicators.ts` as your own notes.

---

### Checkpoint

- What is the difference between `null` and `undefined` in JavaScript?
- What does `async` on a function declaration mean? What does `await` do inside it?
- What is a TypeScript `interface`? How is it different from a `type` alias?
- What does `Record<string, number>` mean?
- In `indicators.ts`, why do `sma()`, `ema()`, and `wma()` return arrays with `NaN` at the beginning?
- What is a union type? Write the `Signal` type from memory.

---

### Resources

- MDN: JavaScript Guide — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
- TypeScript Handbook — https://www.typescriptlang.org/docs/handbook/intro.html
- TypeScript for Java/C# programmers — https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes-oop.html
- JavaScript Promises and async/await — https://javascript.info/async

---

## Module 2: Node.js & npm

**Goal**: Understand the JavaScript runtime that powers the server side of this app, and the package ecosystem it uses.

---

### Theory

#### What Is Node.js?

Node.js is a JavaScript runtime built on Chrome's V8 engine. It lets you run JavaScript outside a browser — on a server, in a terminal, as a build tool.

If you know Java: Node.js is to JavaScript what the JVM is to Java bytecode. If you know C: Node.js is like a specialized interpreter that also provides a standard library for file I/O, networking, etc.

**Key properties of Node.js:**

1. **Single-threaded**: There is one main thread. It cannot be blocked by slow operations.
2. **Event-driven**: Instead of threads waiting for I/O, Node.js uses callbacks and an event loop.
3. **Non-blocking I/O**: File reads, network calls, database queries — all are asynchronous by default.

#### The Event Loop

This is the most important concept for understanding Node.js. Here is the mental model:

```
while (there is work to do) {
  1. Run all synchronous code until the call stack is empty
  2. Process any completed I/O callbacks (network responses, file reads)
  3. Process any timers that have expired (setTimeout, setInterval)
  4. Process any "microtasks" (resolved Promises)
  5. Repeat
}
```

When your server calls `fetchJSON()` in `server/routes.ts`:
- It starts an HTTPS request and registers a callback for when it completes.
- The event loop continues running — it can handle other incoming HTTP requests while waiting.
- When Yahoo Finance responds, the callback runs and processes the data.
- There is no thread blocked waiting. This is how Node.js handles thousands of concurrent connections with one thread.

**Analogy for C developers**: Node.js is like `select()` or `epoll()` — event-driven I/O multiplexing — but with a much friendlier API (async/await instead of callback hell).

#### npm and package.json

npm (Node Package Manager) is the standard package manager for JavaScript/Node.js.

- `npm install` reads `package.json` and downloads all listed packages into `node_modules/`.
- `node_modules/` is never committed to git (like a Maven `.m2` directory or Python `venv`).
- `package-lock.json` locks exact versions (like Maven's `pom.xml` with version pinning).

**Anatomy of `package.json`**:

```json
{
  "name": "my-project",
  "version": "1.0.0",

  "scripts": {
    "dev": "tsx server/index.ts",
    "build": "...",
    "start": "node dist/index.cjs"
  },

  "dependencies": {
    "express": "^5.0.0"
  },

  "devDependencies": {
    "typescript": "^5.0.0"
  }
}
```

- `scripts`: shell commands you can run via `npm run <name>`. `npm run dev` runs `tsx server/index.ts`.
- `dependencies`: packages needed in production (the running server).
- `devDependencies`: packages needed only during development/build (TypeScript compiler, Vite, etc.).
- `^5.0.0` means "5.x.x — any version compatible with 5.0.0".

#### CommonJS vs ES Modules

You will see two import styles in this codebase:

```typescript
// ES Module style (used everywhere in this project)
import express from "express";
import { useState } from "react";

// CommonJS style (older Node.js, still common in some config files)
const express = require("express");
```

ES Modules are the modern standard. TypeScript compiles them as appropriate for each context. The `tsconfig.json` in this project uses `"module": "ESNext"`.

---

### Code Walk-Through

#### `package.json` (examine each section)

Open the file at the project root. Walk through it systematically:

**Scripts section:**
- `"dev": "tsx server/index.ts"` — runs the server with `tsx`, which transpiles TypeScript on the fly (no compilation step needed in development). Vite dev middleware is automatically attached inside `server/index.ts` when not in production.
- `"build": "vite build && esbuild ..."` — builds the client (Vite produces optimized JS/CSS into `dist/public/`), then compiles the server (esbuild bundles `server/index.ts` into `dist/index.cjs`).
- `"start": "node dist/index.cjs"` — runs the production bundle.
- `"check": "tsc"` — type-checks all TypeScript without compiling (uses `"noEmit": true` in `tsconfig.json`).

**Dependencies section** — key packages to know:
- `express`: The web server framework.
- `react`, `react-dom`: The UI library.
- `@tanstack/react-query`: Data fetching and caching for React.
- `wouter`: Lightweight URL router for React.
- `recharts`: Chart library (installed but not yet fully used — great for the capstone project).
- `zod`: Runtime data validation.
- `tailwindcss`: Utility-first CSS framework.

**DevDependencies** — packages only needed to build:
- `typescript`: The TypeScript compiler.
- `tsx`: TypeScript execution for development.
- `vite`: Development server and production bundler for the client.
- `esbuild`: Fast bundler for the server.
- `@vitejs/plugin-react`: Vite plugin that handles React JSX transformation.

---

### Hands-On Exercise

**Explore Node.js directly and understand the module system.**

Open a terminal in the project directory.

**Exercise 1: Run Node.js directly**
```bash
node -e "console.log('Node version:', process.version)"
node -e "console.log('Platform:', process.platform)"
```

**Exercise 2: Inspect node_modules**
```bash
ls node_modules | head -20
```
You will see hundreds of directories. Each is a package. The `express` directory contains the Express web framework.

**Exercise 3: Read the Express package**
```bash
cat node_modules/express/package.json
```
Notice it has its own `dependencies`. When you installed Express, npm also installed Express's dependencies. This is the dependency tree.

**Exercise 4: Understand the dev script**

In `package.json`, find the `dev` script. It runs `tsx server/index.ts`. Now:

1. Open `server/index.ts`. Notice line 81-86: if `NODE_ENV !== "production"`, it imports `setupVite` from `"./vite"`. This attaches Vite's dev middleware, which handles serving the React client with hot-module replacement.
2. Notice line 92: `const port = parseInt(process.env.PORT || "5000", 10)`. The port comes from an environment variable, defaulting to 5000.

**Exercise 5: Add a console.log to trace startup**

In `server/index.ts`, temporarily add a `console.log` right before `httpServer.listen()`:

```typescript
console.log("Environment:", process.env.NODE_ENV || "development");
console.log("Starting server on port:", port);
```

Run `npm run dev` and see the output.

---

### Checkpoint

- What is the Node.js event loop and why does it matter?
- What is `npm install` doing? Where does it put packages?
- What is the difference between `dependencies` and `devDependencies`?
- What does `npm run dev` actually execute?
- What is `tsx` and why do we use it instead of running `node server/index.ts` directly?
- What is the difference between ES Modules (`import`) and CommonJS (`require`)?

---

### Resources

- Node.js Documentation — https://nodejs.org/en/docs
- npm Documentation — https://docs.npmjs.com/
- The Node.js Event Loop — https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
- ES Modules vs CommonJS — https://nodejs.org/api/esm.html

---

## Module 3: The HTTP Protocol

**Goal**: Understand how browsers and servers communicate, and how to inspect and trace HTTP traffic in this app.

---

### Theory

#### HTTP Fundamentals

HTTP (HyperText Transfer Protocol) is the language browsers and servers use to communicate. Every interaction is a **request** from the client and a **response** from the server.

**An HTTP request has:**
- A **method**: GET, POST, PUT, DELETE, PATCH
- A **URL**: `/api/ohlcv?symbols=AAPL`
- **Headers**: metadata (Content-Type, Authorization, User-Agent, etc.)
- A **body**: optional data payload (used with POST, PUT)

**An HTTP response has:**
- A **status code**: 200 OK, 404 Not Found, 500 Internal Server Error, etc.
- **Headers**: metadata (Content-Type, etc.)
- A **body**: the actual data

**HTTP Methods:**

| Method | Purpose | Analogy |
|--------|---------|---------|
| GET | Read data, no side effects | Read from memory |
| POST | Create new resource | Allocate + initialize |
| PUT | Replace entire resource | Overwrite |
| PATCH | Partially update resource | Update specific fields |
| DELETE | Remove resource | Free memory |

This app uses only `GET`. It only reads data, never writes.

#### Query Parameters

Query parameters are key-value pairs appended to a URL after a `?`:

```
/api/ohlcv?symbols=AAPL,NVDA
```

- `symbols` is the parameter name
- `AAPL,NVDA` is the value

In `server/routes.ts` line 154:
```typescript
const symbolsParam = (req.query.symbols as string) || "";
```

Express parses query parameters automatically. `req.query` is an object containing all of them.

#### JSON: The Universal Data Format

JSON (JavaScript Object Notation) is a text format for serializing structured data. It is the standard data exchange format for web APIs.

```json
{
  "data": {
    "AAPL": [
      { "date": "2024-01-02", "open": 185.00, "close": 187.15, "volume": 55000000 }
    ]
  },
  "source": "yahoo",
  "fetchedAt": "2024-01-15T10:30:00Z"
}
```

Rules:
- Keys must be double-quoted strings.
- Values can be strings, numbers, booleans, `null`, arrays `[]`, or objects `{}`.
- No trailing commas.
- No comments.

In JavaScript/TypeScript: `JSON.stringify(obj)` converts an object to a JSON string; `JSON.parse(str)` converts a JSON string back to an object.

#### The fetch() API

`fetch()` is the browser's built-in function for making HTTP requests:

```javascript
// Make a GET request
const response = await fetch("/api/ohlcv?symbols=AAPL");

// Check if it succeeded (status 200-299)
if (!response.ok) {
  throw new Error(`HTTP error: ${response.status}`);
}

// Parse the JSON body
const data = await response.json();
```

Two `await`s are needed: one to wait for the response headers (when the server starts responding), and one to wait for the response body (which may still be streaming).

---

### Code Walk-Through

#### `client/src/lib/queryClient.ts` (All 57 lines)

This file contains all the HTTP plumbing for the client.

**Lines 1-3**: `API_BASE` is normally an empty string (meaning requests go to the same origin). The `__PORT_5000__` pattern is a placeholder that a deployment system might replace.

**Lines 5-10**: `throwIfResNotOk()` — a helper that throws an error if the HTTP status is not 2xx. This converts HTTP errors into JavaScript exceptions that `try/catch` can handle.

**Lines 12-25**: `apiRequest()` — the main HTTP function used throughout the app. It:
1. Constructs the full URL by combining `API_BASE` and the given URL.
2. Sets `Content-Type: application/json` header if there is a request body.
3. Calls `fetch()` and awaits the response.
4. Calls `throwIfResNotOk()` to turn non-2xx responses into exceptions.
5. Returns the raw `Response` object (the caller can then call `.json()` on it).

**Lines 27-41**: `getQueryFn` — a factory function for TanStack React Query. Not used directly in this app, but part of the boilerplate.

**Lines 43-56**: `queryClient` — the React Query configuration. `staleTime: Infinity` means cached data never expires, preventing unnecessary re-fetches.

#### `server/routes.ts` (Lines 152-214)

The route handler:

**Line 152**: `app.get("/api/ohlcv", async (req, res) => {` — registers a handler for `GET /api/ohlcv`. The `async` keyword lets us use `await` inside.

**Lines 154-160**: Parse and validate the `symbols` query parameter. The regex `/^[A-Z.\-]{1,10}$/` accepts only uppercase letters, dots, and hyphens (valid ticker symbols). `.slice(0, 5)` enforces a maximum of 5 symbols.

**Lines 162-165**: If no valid symbols were found, return a 400 Bad Request immediately.

**Lines 172-189**: Loop over symbols, fetching each from Yahoo Finance. If Yahoo fails, fall back to mock data.

**Lines 204-209**: Build and send the JSON response. `res.json()` sets `Content-Type: application/json` automatically and serializes the object.

---

### Hands-On Exercise

**Inspect live HTTP traffic.**

1. Run the app: `npm run dev`
2. Open `http://localhost:5000` in Chrome or Firefox.
3. Press **F12** to open Developer Tools.
4. Click the **Network** tab.
5. Click **XHR** or **Fetch** filter (to only see API calls, not HTML/JS/CSS).
6. Type `AAPL NVDA` in the terminal app and press Enter.

Examine the request:
- Click the `/api/ohlcv?symbols=AAPL%2CNVDA` entry.
- **Headers tab**: note the Request URL, Method (GET), Status Code (200 OK).
- **Response tab**: you will see raw JSON. Try to find the `AAPL.close` values for the first 3 rows.
- **Preview tab**: a tree view of the JSON — much easier to read.

Now test the API directly. Open a new browser tab and navigate to:
```
http://localhost:5000/api/ohlcv?symbols=AAPL
```
You will see the raw JSON response. This is what the browser receives.

**Exercise 2: Test error handling.**

Navigate to:
```
http://localhost:5000/api/ohlcv?symbols=INVALIDTICKER123456
```
You should see either an error response or mock data, depending on whether Yahoo Finance returns an error for that ticker.

**Exercise 3: Test the 400 case.**

Navigate to:
```
http://localhost:5000/api/ohlcv
```
No `symbols` parameter. You should get `{"error": "No valid symbols provided"}` with status 400.

---

### Checkpoint

- What HTTP method does this app use for fetching stock data?
- What is a query parameter? How does the server read it?
- What does HTTP status 200 mean? What about 400? 500?
- What are two reasons you need two `await`s when using `fetch()`?
- In `queryClient.ts`, what does `throwIfResNotOk()` do and why is it needed?
- What does `res.json()` do in Express?

---

### Resources

- MDN: HTTP — https://developer.mozilla.org/en-US/docs/Web/HTTP
- MDN: fetch() API — https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
- MDN: HTTP Status Codes — https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
- JSON.org — https://www.json.org/json-en.html

---

## Module 4: Express.js — Building a Web Server

**Goal**: Understand how Express works and be able to add new routes and middleware to this server.

---

### Theory

#### What Is Express?

Express is a minimal web framework for Node.js. If you know Java: it is like a stripped-down Spring MVC. If you know C: it is like a library that wraps `epoll` + HTTP parsing into a clean routing API.

Express gives you:
1. **Routing**: map URLs to handler functions.
2. **Middleware**: chain of functions that process requests before they reach handlers.
3. **Request/Response objects**: typed wrappers around Node.js's raw `IncomingMessage`/`ServerResponse`.

#### The Middleware Pipeline

Every HTTP request flows through a pipeline of middleware functions. Each middleware has the signature:

```typescript
(req: Request, res: Response, next: NextFunction) => void
```

- `req`: the incoming request (URL, headers, body, query params, etc.)
- `res`: the outgoing response (methods: `.json()`, `.send()`, `.status()`, etc.)
- `next`: a function — call it to pass control to the next middleware; do NOT call it to stop the pipeline

The pipeline for this app:

```
Incoming Request
      ↓
express.json()          ← parse JSON request bodies
      ↓
express.urlencoded()    ← parse form data request bodies
      ↓
logger middleware       ← log request timing (server/index.ts lines 36-60)
      ↓
GET /api/ohlcv          ← the route handler (server/routes.ts)
      ↓
error handler           ← catch any thrown errors (server/index.ts lines 65-76)
      ↓
Vite dev server         ← serve React client (development only)
      (or static files in production)
```

Each middleware calls `next()` to pass control forward. If any middleware calls `res.json()` or `res.send()`, the pipeline stops and the response is sent.

#### Routing

Routes are registered with `app.get()`, `app.post()`, etc.:

```typescript
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/users", (req, res) => {
  const { name, email } = req.body;
  // create user...
  res.status(201).json({ id: newId, name, email });
});
```

Route parameters use `:` syntax:
```typescript
app.get("/api/stock/:symbol", (req, res) => {
  const { symbol } = req.params;  // e.g., "AAPL"
  res.json({ symbol });
});
```

#### Error Handling

Express has a special error-handling middleware with four parameters:

```typescript
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || 500;
  res.status(status).json({ message: err.message });
});
```

When any route throws an error or calls `next(error)`, Express skips to this handler. This is why route handlers in this app do not need to handle every possible failure — they can just `throw`, and the error handler will catch it.

---

### Code Walk-Through

#### `server/index.ts` (All 103 lines)

**Lines 1-4**: Imports. `express` is the framework. `registerRoutes` is the routes module. `createServer` from Node's `http` module wraps Express in an HTTP server (needed for WebSocket support and consistent server management).

**Lines 6-7**: Create the Express app and HTTP server.

**Lines 9-13**: TypeScript module augmentation — adding `rawBody` to the `IncomingMessage` interface. This is a TypeScript pattern for extending third-party types.

**Lines 15-21**: `express.json()` middleware. Parses the JSON body of incoming requests. The `verify` callback stores the raw buffer for potential signature verification (e.g., webhook validation). After this middleware, `req.body` is a parsed JavaScript object.

**Line 23**: `express.urlencoded()` middleware. Parses HTML form-encoded bodies (e.g., `name=Alice&age=30`).

**Lines 25-34**: The `log()` utility function. Formats log messages with a timestamp prefix.

**Lines 36-60**: Custom logging middleware. This is a real example of Express middleware in action:
- It intercepts `res.json` by replacing it with a wrapper that captures the response body before sending.
- On `res.finish` event (after response is sent), it logs the method, path, status code, duration, and a snippet of the JSON response.

**Lines 62-64**: `registerRoutes()` is called. This attaches the `/api/ohlcv` route to the app.

**Lines 65-76**: Error-handling middleware. Note: it has four parameters — this is how Express identifies it as an error handler. It reads `err.status` or defaults to 500.

**Lines 81-86**: Conditional Vite setup. In development, Vite's dev middleware is attached, which proxies requests to the React development server and enables HMR. In production, static files from `dist/public` are served instead.

**Lines 88-101**: Start listening. The `0.0.0.0` host means "accept connections on all network interfaces" — necessary for Docker/cloud environments.

#### `server/routes.ts` — `fetchOHLCVForSymbol()` (Lines 51-98)

This function demonstrates real-world async Node.js code:

**Lines 52-54**: Build the Yahoo Finance URL. `encodeURIComponent()` escapes special characters in the symbol (needed for symbols like `BRK.B`).

**Line 56**: `await fetchJSON(url)` — calls Yahoo Finance and waits for the response.

**Lines 58-62**: Navigate the Yahoo Finance JSON response structure using optional chaining (`?.`). The `?.` operator returns `undefined` instead of throwing if any intermediate value is `null`/`undefined`. This is like safe pointer dereferencing.

**Lines 64-70**: Extract the price arrays from the nested JSON. Each is typed as `(number | null)[]` because Yahoo sometimes returns nulls for missing trading days.

**Lines 72-94**: Loop over timestamps, skip rows with null values (line 82), convert Unix timestamps to ISO date strings (line 84-85), and build the output array.

---

### Hands-On Exercise

**Add a `GET /api/health` endpoint.**

This is the "hello world" of web server development. Every production server has a health check endpoint.

Open `server/routes.ts`. Before the `registerRoutes` function ends (before the closing `}`), add:

```typescript
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});
```

Place this BEFORE the `app.get("/api/ohlcv", ...)` handler but inside `registerRoutes`.

After saving, the server should auto-restart (tsx watches for changes). Visit:
```
http://localhost:5000/api/health
```

You should see:
```json
{
  "status": "ok",
  "uptime": 42.5,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Bonus exercise**: Add a middleware that adds a custom header to every API response:

```typescript
app.use("/api", (req, res, next) => {
  res.setHeader("X-Powered-By", "Bloomberg Terminal");
  next();  // don't forget to call next()!
});
```

Add this near the top of `registerRoutes`, before any routes. Verify it works by checking the Response Headers in DevTools.

---

### Checkpoint

- What are the three parameters of a regular Express middleware function?
- What is the difference between a middleware and a route handler?
- What does calling `next()` do? What happens if you forget to call it?
- How does Express know that a four-parameter middleware function is an error handler?
- What does `express.json()` do? What would happen without it?
- In `server/routes.ts`, what does `req.query.symbols` contain?

---

### Resources

- Express.js Documentation — https://expressjs.com/en/guide/routing.html
- Express Middleware Guide — https://expressjs.com/en/guide/using-middleware.html
- Express Error Handling — https://expressjs.com/en/guide/error-handling.html

---

## Module 5: React — Building User Interfaces

**Goal**: Understand React's component model, state management, and rendering model well enough to confidently read and modify `Terminal.tsx`.

---

### Theory

#### What Is React?

React is a JavaScript library for building user interfaces. Its central idea: **UI is a function of state**.

```
UI = f(state)
```

When state changes, React re-runs the function and updates only the parts of the DOM that actually changed. You describe *what* the UI should look like for a given state. React figures out *how* to update the actual browser DOM efficiently.

If you know C: React is like a rendering loop that only redraws changed pixels instead of clearing the screen every frame.
If you know Java: React components are like Java beans whose `toString()` is called whenever a property changes, and the framework diffs the output to determine DOM updates.

#### Components

A React component is a function that returns JSX (described below):

```typescript
function Greeting({ name }: { name: string }) {
  return <h1>Hello, {name}!</h1>;
}

// Usage: <Greeting name="World" />
```

Components are composable — you build complex UIs by nesting simple components.

#### JSX

JSX is HTML-like syntax in JavaScript. It is syntactic sugar compiled to `React.createElement()` calls:

```jsx
// JSX
const element = <div style={{ color: "red" }}>Hello</div>;

// What it compiles to
const element = React.createElement("div", { style: { color: "red" } }, "Hello");
```

Key JSX rules:
- Use `className` instead of `class` (because `class` is a reserved word in JavaScript).
- JavaScript expressions go in `{}`: `<span>{count}</span>`.
- Style is an object, not a string: `style={{ color: "red", fontSize: 12 }}` (note double braces: outer `{}` for JSX expression, inner `{}` for the object).
- Every element must be closed: `<br />` not `<br>`.
- A component must return a single root element (or a fragment `<>...</>`).

#### Props

Props (properties) are how you pass data into a component — like function arguments:

```typescript
// Define prop types with an interface
interface SignalBadgeProps {
  signal: Signal;
  large?: boolean;
}

// Destructure props in the function signature
function SignalBadge({ signal, large }: SignalBadgeProps) {
  return <span style={{ color: SIGNAL_COLORS[signal] }}>{signal}</span>;
}

// Pass props when using the component
<SignalBadge signal="BUY" large={true} />
```

In `Terminal.tsx`, all the small helper components (`SignalBadge`, `TrendArrow`, `CategoryTag`) receive their data via props.

#### State (useState)

State is data that can change over time within a component. When state changes, the component re-renders (re-executes, returning updated JSX).

```typescript
import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);  // initial value is 0

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  );
}
```

`useState` returns a tuple: `[currentValue, setterFunction]`. Calling the setter triggers a re-render.

**Critical rule**: Never mutate state directly. Always use the setter:

```typescript
// WRONG — React won't detect this change
analyses.push(newAnalysis);

// CORRECT — creates a new array, React detects the change
setAnalyses([...analyses, newAnalysis]);
```

#### Effects (useEffect)

`useEffect` runs side effects — code that has effects outside the component (timers, subscriptions, manual DOM operations):

```typescript
useEffect(() => {
  // This runs after every render where [dependency] changed
  const timer = setInterval(() => {
    doSomething();
  }, 1000);

  // The return value is a cleanup function
  return () => clearInterval(timer);
}, [dependency]);  // empty array [] means run only once on mount
```

In `Terminal.tsx` line 77-80:
```typescript
useEffect(() => {
  const t = setInterval(() => setClock(new Date()), 1000);
  return () => clearInterval(t);
}, []);
```

This runs once when the component mounts, starts a 1-second timer that updates the clock, and returns a cleanup function that cancels the timer when the component unmounts.

#### useCallback (Memoizing Functions)

`useCallback` memoizes a function — it returns the same function reference across renders unless its dependencies change:

```typescript
const handleRun = useCallback(() => {
  // This function is only recreated when inputValue or doAnalysis changes
  const parsed = inputValue.toUpperCase().split(/[,\s]+/)...
  doAnalysis(parsed);
}, [inputValue, doAnalysis]);  // dependency array
```

Without `useCallback`, a new function object would be created on every render, potentially causing unnecessary re-renders of child components that receive the function as a prop.

---

### Code Walk-Through

#### `client/src/main.tsx` (9 lines)

The entry point:
- Line 5-7: If there is no URL hash, set it to `#/`. This ensures the router starts at the root route.
- Line 9: `createRoot()` finds the `<div id="root">` in the HTML and tells React to take ownership of its contents. `.render(<App />)` renders the `App` component into that div.

#### `client/src/App.tsx` (13 lines)

The router:
- `Router hook={useHashLocation}` configures wouter to use hash-based routing (`#/` instead of `/`).
- `Route path="/" component={Terminal}` renders `Terminal` when the URL is `#/`.

#### `client/src/pages/Terminal.tsx` — State Variables (Lines 67-76)

```typescript
const [inputValue, setInputValue] = useState("");
const [analyses, setAnalyses] = useState<StockAnalysis[]>([]);
const [loading, setLoading] = useState(false);
const [activeCategory, setActiveCategory] = useState<string | null>(null);
const [clock, setClock] = useState(new Date());
const [error, setError] = useState<string | null>(null);
const [fetchedAt, setFetchedAt] = useState<string | null>(null);
const [dataSource, setDataSource] = useState<string | null>(null);
```

Map each state variable to what it controls:
- `inputValue` — the text in the ticker input box.
- `analyses` — the array of computed `StockAnalysis` objects (one per symbol). The main data.
- `loading` — true while the API request is in-flight (shows the spinner).
- `activeCategory` — which category filter is active (null = show all).
- `clock` — the current time displayed in the header.
- `error` — any error message to display.
- `fetchedAt` — timestamp of when data was fetched.
- `dataSource` — "yahoo", "mock", or "mixed".

#### `client/src/pages/Terminal.tsx` — Small Components (Lines 30-65)

Before the main `Terminal` function, three small helper components are defined:

- `SignalBadge` (line 30): renders a colored badge (e.g., "BUY" in green). Takes `signal` and optional `large` props.
- `TrendArrow` (line 44): renders ▲, ▼, or ◆ depending on trend direction.
- `CategoryTag` (line 50): renders a colored category label.

These are not in separate files — they are "private" sub-components defined in the same file, only used by `Terminal`.

---

### Hands-On Exercise

**Add a Clear button that resets analyses to [].**

In `Terminal.tsx`, find the RUN button (around line 202-213). Add a Clear button right after it:

```typescript
{analyses.length > 0 && (
  <button
    onClick={() => {
      setAnalyses([]);
      setError(null);
      setFetchedAt(null);
      setDataSource(null);
    }}
    style={{
      background: "transparent",
      border: "1px solid #2a3a4e",
      color: "#5a6a7a",
      padding: "4px 10px",
      fontSize: 10,
      fontFamily: "inherit",
      cursor: "pointer",
      borderRadius: 2,
    }}
  >
    CLEAR
  </button>
)}
```

The `{analyses.length > 0 && (...)}` pattern conditionally renders the button — it only appears when there are analyses to clear. This is idiomatic React: conditional rendering with `&&`.

After saving, run an analysis, then verify the Clear button appears and works.

---

### Checkpoint

- What is the mental model of React? (UI = ?)
- What are props? How are they different from state?
- What happens when you call a state setter function?
- What is the "dependency array" in `useEffect` and `useCallback`?
- Why is it wrong to mutate state directly (e.g., `analyses.push(x)` instead of `setAnalyses([...analyses, x])`)?
- What are the double braces in `style={{ color: "red" }}`?

---

### Resources

- React Documentation — https://react.dev/
- React: Thinking in React — https://react.dev/learn/thinking-in-react
- React Hooks Reference — https://react.dev/reference/react/hooks
- MDN: JavaScript Spread syntax — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax

---

## Module 6: Connecting Frontend to Backend

**Goal**: Trace the complete data flow from user input to rendered indicators, crossing the network boundary.

---

### Theory

#### The Request Lifecycle

When the user types `AAPL` and presses Enter, this exact sequence happens:

```
1. User presses Enter
   → onKeyDown handler calls handleRun()

2. handleRun() (Terminal.tsx line 138)
   → parses inputValue: "AAPL" → ["AAPL"]
   → calls doAnalysis(["AAPL"])

3. doAnalysis() (Terminal.tsx line 82)
   → setLoading(true)  [triggers re-render, spinner appears]
   → calls apiRequest("GET", "/api/ohlcv?symbols=AAPL")

4. apiRequest() (queryClient.ts line 12)
   → calls fetch("/api/ohlcv?symbols=AAPL")
   → awaits response headers (yields to event loop)

5. Node.js event loop handles the HTTP request:
   → Express routes to GET /api/ohlcv handler
   → parsesvation symbols: ["AAPL"]
   → calls fetchOHLCVForSymbol("AAPL")
   → calls fetchJSON("https://query1.finance.yahoo.com/v8/...")
   → awaits Yahoo Finance response

6. Yahoo Finance responds (or mock data is used)
   → fetchOHLCVForSymbol() processes raw JSON into OHLCVRow[]
   → route handler builds response: { data: { AAPL: [...500 rows] }, source: "yahoo" }
   → res.json() sends the response

7. Back in the browser:
   → fetch() resolves with the Response object
   → response.json() is called, parsing the JSON
   → doAnalysis() resumes after the await

8. doAnalysis() processes the data:
   → for each symbol: computeAllIndicators(data)  [runs 50 calculations]
   → synthesizeSignal(indicators)  [weighted voting]
   → builds StockAnalysis object
   → setAnalyses(results)  [triggers re-render]
   → setLoading(false)    [spinner disappears]

9. React re-renders Terminal:
   → analyses array now has data
   → the indicator table is rendered from the data
   → User sees results
```

#### Why Two Awaits for fetch()?

```typescript
const response = await fetch(url);  // await 1: headers arrive
const json = await response.json(); // await 2: body arrives
```

HTTP responses are streamed. The headers arrive first (immediately), then the body arrives (the response body could be megabytes). The first `await` resolves when headers are received. The second `await` resolves when the entire body has been received and parsed as JSON.

#### TanStack React Query

React Query is a data-fetching library that adds caching, loading state, and error state management on top of `fetch`. In this app, React Query is configured but the main data fetching in `doAnalysis()` uses plain `fetch` via `apiRequest()` directly. The `queryClient` is still set up (it provides caching infrastructure and could be used to add caching later).

The key configuration in `queryClient.ts`:
```typescript
staleTime: Infinity,        // once fetched, never re-fetch automatically
refetchOnWindowFocus: false, // don't re-fetch when user switches tabs
retry: false,                // don't retry on failure
```

---

### Code Walk-Through

#### `client/src/pages/Terminal.tsx` — `doAnalysis()` (Lines 82-136)

Read through this function line by line:

**Lines 83-84**: Reset error and show loading spinner before the async work begins.

**Line 88**: `apiRequest("GET", `/api/ohlcv?symbols=${encodeURIComponent(symbolsParam)}`)` — `encodeURIComponent` handles the comma: `AAPL,NVDA` becomes `AAPL%2CNVDA` in the URL. The server will decode it back.

**Line 89**: `response.json()` parses the JSON body. Note: this is the second await for the `fetch()`.

**Lines 91-93**: Validate the response before processing. If the server returned an error, throw immediately.

**Lines 98-115**: The core processing loop. For each symbol:
1. Get the raw OHLCV array from the response map.
2. Skip if insufficient data (less than 10 rows).
3. Run all 50 indicators with `computeAllIndicators(data)`.
4. Synthesize the overall signal with `synthesizeSignal(indicators)`.
5. Build a `StockAnalysis` object and push to `results`.

**Lines 122-129**: Update all state in sequence. React batches these into a single re-render.

**Lines 130-133**: `catch` block handles any error from the entire try block — network failures, parse errors, anything. The `err?.message` uses optional chaining because `err` is typed as `any`.

**Line 135**: `finally` always runs, even if there's an error — clears the loading state.

#### `server/routes.ts` — `fetchJSON()` (Lines 17-45)

This function uses Node.js's built-in `https` module instead of `fetch`. (In a browser environment, you'd use `fetch`. In Node.js before version 18, `fetch` was not available, so the `https` module was standard.)

The pattern:
1. `https.get(url, options, callback)` starts an HTTP request and calls `callback` when headers arrive.
2. `res.on("data", ...)` accumulates chunks of the response body.
3. `res.on("end", ...)` fires when the response body is complete — parse JSON and resolve the Promise.
4. `req.on("error", reject)` handles network errors.
5. `req.setTimeout(15000, ...)` sets a 15-second timeout to avoid hanging indefinitely.

---

### Hands-On Exercise

**Add console.log statements to trace the entire data flow.**

This exercise helps you understand the timing of async operations.

In `Terminal.tsx`, `doAnalysis()`:
```typescript
const doAnalysis = useCallback(async (syms: string[]) => {
  console.log("[1] doAnalysis called with:", syms);
  setError(null);
  setLoading(true);
  try {
    console.log("[2] Calling apiRequest...");
    const response = await apiRequest("GET", `/api/ohlcv?symbols=${encodeURIComponent(syms.join(","))}`);
    console.log("[3] Response received, status:", response.status);
    const json = await response.json();
    console.log("[4] JSON parsed. Symbols:", Object.keys(json.data || {}));

    // ... rest of function

    setAnalyses(results);
    console.log("[5] setAnalyses called with", results.length, "results");
  } catch (err: any) {
    console.error("[ERROR]", err?.message);
    setError(err?.message || "Failed to fetch market data");
  } finally {
    setLoading(false);
    console.log("[6] Loading cleared");
  }
}, []);
```

Open the browser console (F12 > Console tab). Run an analysis. Observe the numbered logs and their timestamps. Notice:
- Logs 1, 2 appear instantly.
- Log 3 appears after ~200-2000ms (network round-trip to Yahoo Finance).
- Log 4 appears almost immediately after log 3.
- Log 5 appears after the JavaScript indicator math runs.
- Log 6 appears last.

---

### Checkpoint

- What is the exact sequence of events from "user presses Enter" to "indicators appear on screen"?
- Why are there two `await`s in the fetch pattern?
- What does `encodeURIComponent` do and why is it needed?
- Why does `doAnalysis` have a `finally` block? What would happen if it didn't?
- What is `setLoading(true)` followed by `setLoading(false)` doing visually?

---

### Resources

- MDN: Using the Fetch API — https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
- TanStack Query (React Query) docs — https://tanstack.com/query/latest/docs/framework/react/overview
- Node.js https module — https://nodejs.org/api/https.html

---

## Module 7: Technical Indicators — The Domain Logic

**Goal**: Understand the financial mathematics implemented in `indicators.ts` and how the weighted voting system produces an overall signal.

---

### Theory

#### What Are Technical Indicators?

Technical indicators are mathematical formulas applied to historical price and volume data. They attempt to identify patterns that suggest future price direction. Traders use them to make buy/sell decisions.

This app does not make investment decisions — it computes indicators as a data analysis exercise. The computed values are interesting examples of real-world numerical algorithms.

**OHLCV: The Atomic Unit**

Every trading day produces one OHLCV record:
- **Open**: the price at market open
- **High**: the highest price reached during the day
- **Low**: the lowest price reached during the day
- **Close**: the price at market close (the most commonly used value)
- **Volume**: number of shares traded

All 50 indicators in this app are computed from these five fields over ~500 days of history.

#### The Five Categories

The 50 indicators are organized into five categories:

| Category | Description | Examples |
|----------|-------------|---------|
| Momentum | How fast is price changing? | RSI, MACD, Stochastic |
| Trend | What direction is price going? | ADX, Ichimoku, Parabolic SAR |
| Volatility | How much is price moving? | Bollinger Bands, ATR |
| Volume | Is volume confirming the trend? | OBV, MFI, CMF |
| Moving Avg | Smoothed price averages | SMA20, EMA50, VWMA |

---

### Deep Dive: Five Key Indicators

#### Indicator 1: Simple Moving Average (SMA)

The simplest indicator. Average of the last N closing prices.

```
SMA(N) = (Close[t] + Close[t-1] + ... + Close[t-N+1]) / N
```

In `indicators.ts` lines 29-38:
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

**Signal logic** (for SMA50, around line 561 in indicators.ts):
- Price above SMA50 = BUY (price is above the 50-day average, uptrend)
- Price below SMA50 = SELL (price is below the average, downtrend)

#### Indicator 2: RSI (Relative Strength Index)

RSI measures whether a stock is overbought (likely to fall) or oversold (likely to rise). It is computed from the ratio of average gains to average losses over 14 days.

```
RS = average_gain_14 / average_loss_14
RSI = 100 - (100 / (1 + RS))
```

RSI ranges from 0 to 100:
- Above 70 = overbought = SELL signal
- Below 30 = oversold = BUY signal
- 40-60 = neutral

In `indicators.ts` lines 169-187:
```typescript
let avgGain = 0, avgLoss = 0;
for (let i = 1; i <= period; i++) {
  const diff = closes[i] - closes[i - 1];
  if (diff > 0) avgGain += diff;
  else avgLoss += Math.abs(diff);
}
avgGain /= period;
avgLoss /= period;

// Then apply Wilder's smoothing for each subsequent day:
for (let i = period + 1; i < n; i++) {
  const diff = closes[i] - closes[i - 1];
  avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
  avgLoss = (avgLoss * (period - 1) + (diff < 0 ? Math.abs(diff) : 0)) / period;
}
const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
const rsi = 100 - 100 / (1 + rs);
```

#### Indicator 3: MACD (Moving Average Convergence Divergence)

MACD is the difference between two EMAs — one short-term (12 days) and one long-term (26 days). A 9-day EMA of MACD is called the "signal line". The difference between MACD and signal line is the "histogram".

```
MACD Line = EMA(12) - EMA(26)
Signal Line = EMA(MACD, 9)
Histogram = MACD Line - Signal Line
```

**Signal logic**: If the histogram is positive and growing (MACD crossing above signal line) = BUY. If negative and falling = SELL.

In `indicators.ts` lines 189-200:
```typescript
const macdLine: number[] = [];
for (let i = 0; i < n; i++) macdLine.push(ema12[i] - ema26[i]);
const signalLine = ema(macdLine.map(v => isNaN(v) ? 0 : v), 9);
const histogram = last(macdLine) - last(signalLine);
const prevHist = prevValid(macdLine.map((v, i) => v - (signalLine[i] || 0)));
const signal = histogram > 0 && histogram > prevHist ? "BUY"
             : histogram < 0 && histogram < prevHist ? "SELL"
             : "NEUTRAL";
```

Note how `ema12` and `ema26` are pre-computed at line 158-161 and reused here. This avoids redundant computation.

#### Indicator 4: Bollinger Bands

Bollinger Bands measure volatility by drawing "bands" around a 20-day SMA at ±2 standard deviations.

```
Middle Band = SMA(20)
Upper Band = SMA(20) + 2 × StdDev(20)
Lower Band = SMA(20) - 2 × StdDev(20)
```

**Signal logic**: Price near the lower band = BUY (oversold). Price near the upper band = SELL (overbought). The "bandwidth" indicates volatility — narrow bands mean low volatility (often precedes a big move).

#### Indicator 5: OBV (On-Balance Volume)

OBV links volume to price direction. It is a running sum:
- If today's close > yesterday's close: add today's volume
- If today's close < yesterday's close: subtract today's volume

```
OBV[t] = OBV[t-1] + (close > prevClose ? volume : -volume)
```

**Signal logic**: Compare OBV trend to price trend. If OBV is rising while price is flat = BUY (accumulation). If OBV is falling while price is flat = SELL (distribution).

---

### How synthesizeSignal() Works

`synthesizeSignal()` in `indicators.ts` lines 798-823 takes all 50 indicator signals and votes:

```typescript
for (const ind of indicators) {
  switch (ind.signal) {
    case "STRONG BUY":  buyScore += 2; break;
    case "BUY":         buyScore += 1; break;
    case "STRONG SELL": sellScore += 2; break;
    case "SELL":        sellScore += 1; break;
    default:            neutralCount++; break;
  }
}

const total = buyScore + sellScore + neutralCount;
const buyPct = buyScore / total;
const sellPct = sellScore / total;

if (buyPct > 0.6)                        signal = "STRONG BUY";
else if (buyPct > 0.4 && buyPct > sellPct) signal = "BUY";
else if (sellPct > 0.6)                   signal = "STRONG SELL";
else if (sellPct > 0.4 && sellPct > buyPct) signal = "SELL";
else                                       signal = "NEUTRAL";
```

Each indicator votes, with STRONG signals counting twice. If more than 60% of the weight is bullish, the overall signal is STRONG BUY.

---

### Code Walk-Through

#### `client/src/lib/indicators.ts` — `computeAllIndicators()` (Lines 136-793)

**Lines 141-167**: Extract individual arrays from the OHLCV data:
```typescript
const closes = data.map(d => d.close);
const highs   = data.map(d => d.high);
// ...
```
Then pre-compute reusable values: `sma20`, `ema12`, `ema26`, `atr14`, etc. Computing these once and reusing them is a significant performance optimization — without this, many indicators would each redundantly recompute the same moving averages.

**Lines 169-790**: 50 indicator calculations, each wrapped in `try { (() => { ... })(); } catch(e) {}`. This IIFE (Immediately Invoked Function Expression) pattern creates a local scope for each indicator's variables. The `try/catch` ensures one broken indicator does not abort all 50.

---

### Hands-On Exercise

**Compute RSI by hand and verify against the code.**

Take the first 16 closing prices from a real AAPL analysis:
1. Run the app, analyze AAPL.
2. Open browser DevTools Console.
3. Type: (after the data loads in the UI)

```javascript
// After running an analysis, look at the Network tab response
// Copy the first 16 close values from the AAPL data
const closes = [/* paste 16 values */];

const period = 14;
let avgGain = 0, avgLoss = 0;
for (let i = 1; i <= period; i++) {
  const diff = closes[i] - closes[i - 1];
  if (diff > 0) avgGain += diff;
  else avgLoss += Math.abs(diff);
}
avgGain /= period;
avgLoss /= period;

const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
const rsi = 100 - 100 / (1 + rs);
console.log("Manual RSI:", rsi);
```

Compare to the RSI value shown in the app's indicator table for AAPL. Note: the app uses all ~500 data points for a smoother result due to Wilder's smoothing — your manual 16-point calculation will differ. The important thing is to understand the formula.

---

### Checkpoint

- What does OHLCV stand for? What does each field represent?
- Explain RSI in plain English. What does a value of 75 indicate?
- Why does the code pre-compute `sma20`, `ema12`, etc. before the 50 indicator calculations?
- What is the difference between SMA and EMA? When would you prefer one over the other?
- How does `synthesizeSignal()` combine 50 signals into one? What does "STRONG BUY" require?
- Why is each indicator wrapped in `try { (() => { ... })(); } catch(e) {}`?

---

### Resources

- Investopedia: RSI — https://www.investopedia.com/terms/r/rsi.asp
- Investopedia: MACD — https://www.investopedia.com/terms/m/macd.asp
- Investopedia: Bollinger Bands — https://www.investopedia.com/terms/b/bollingerbands.asp
- Investopedia: On-Balance Volume — https://www.investopedia.com/terms/o/onbalancevolume.asp

---

## Module 8: CSS & Styling

**Goal**: Understand how the Bloomberg terminal aesthetic is implemented and how to modify it confidently.

---

### Theory

#### CSS Basics

CSS (Cascading Style Sheets) controls the visual appearance of HTML elements. Every element has a box model:

```
┌──────────────────────────────────┐
│           margin                 │
│  ┌────────────────────────────┐  │
│  │         border             │  │
│  │  ┌──────────────────────┐  │  │
│  │  │       padding        │  │  │
│  │  │  ┌────────────────┐  │  │  │
│  │  │  │    content     │  │  │  │
│  │  │  └────────────────┘  │  │  │
│  │  └──────────────────────┘  │  │
│  └────────────────────────────┘  │
└──────────────────────────────────┘
```

**The `display` property** controls layout:
- `display: flex` — Flexbox: a powerful 1D layout system. Most of the layout in `Terminal.tsx` uses Flexbox.
- `display: block` — stacks vertically (default for `div`, `p`, `h1`).
- `display: inline` — flows inline like text (default for `span`, `a`).

**Flexbox**:
```css
display: flex;
flexDirection: "row"  /* or "column" — which axis is primary */
justifyContent: "space-between"  /* spacing along primary axis */
alignItems: "center"  /* alignment along secondary axis */
gap: "8px"  /* space between children */
flex: "1 1 auto"  /* grow, shrink, base-size — "take available space" */
```

#### CSS Custom Properties (Variables)

CSS custom properties (variables) let you define reusable values:

```css
:root {
  --bb-amber: #ff9800;
  --bb-bg: #0a0e14;
}

/* Use them with var() */
.header {
  color: var(--bb-amber);
  background: var(--bb-bg);
}
```

The `:root` selector means "the root element" (equivalent to `html`). All custom properties defined here are available throughout the document.

In `client/src/index.css` lines 6-47, all Bloomberg theme variables are defined. Changing `--bb-amber` from `#ff9800` to any other color would update every amber accent in the entire app simultaneously.

#### Inline Styles in React

In `Terminal.tsx`, almost all styles are written as inline style objects. This is because:
1. All the data-driven colors (signal colors, category colors) need to be computed from JavaScript values.
2. For a dense data display app, the styles are tightly coupled to the component logic.

```jsx
<span style={{
  color: SIGNAL_COLORS[signal],       // computed from signal value
  background: SIGNAL_BG[signal],      // computed from signal value
  border: `1px solid ${SIGNAL_COLORS[signal]}40`,  // template literal
  fontSize: large ? 11 : 9,           // conditional on prop
}}>
  {signal}
</span>
```

The CSS `color` value `#ff980040` is using hex RGBA — `40` in hex is 64 in decimal, which is 64/255 ≈ 25% opacity. So `#ff980040` means "25% transparent amber". This pattern appears throughout the codebase.

#### Tailwind CSS

Tailwind is a utility-first CSS framework. Instead of writing CSS rules, you apply utility classes directly in HTML/JSX:

```jsx
// Without Tailwind:
<div style={{ display: "flex", alignItems: "center", gap: "8px" }}>

// With Tailwind:
<div className="flex items-center gap-2">
```

This app uses mostly inline styles (for data-driven colors) but Tailwind is available via `tailwind.config.ts` for structural utilities. The base CSS in `index.css` imports Tailwind's base reset.

#### CSS Animations

`client/src/index.css` defines several animations:

```css
/* Glowing text effect */
.bb-glow {
  text-shadow: 0 0 8px var(--bb-amber), 0 0 2px var(--bb-amber);
}

/* Flash animation for data updates */
@keyframes flash-green {
  0%   { background: rgba(0, 230, 118, 0.3); }
  100% { background: transparent; }
}
.flash-up { animation: flash-green 0.6s ease-out; }
```

The `bb-glow` class is applied to the "TA TERMINAL" title in the header (line 174 of `Terminal.tsx`).

#### The Bloomberg Color Palette

Understanding the color choices helps you work with the theme:

| CSS Variable | Hex Value | Usage |
|-------------|-----------|-------|
| `--bb-bg` | `#0a0e14` | Main background (very dark navy) |
| `--bb-surface` | `#0f1419` | Panel backgrounds |
| `--bb-surface-2` | `#141a22` | Header background |
| `--bb-border` | `#1e2836` | Subtle borders |
| `--bb-border-bright` | `#2a3a4e` | Visible borders |
| `--bb-text` | `#c8d0d8` | Main text (cool grey) |
| `--bb-text-muted` | `#5a6a7a` | Secondary text |
| `--bb-amber` | `#ff9800` | Primary accent (the Bloomberg orange) |
| `--bb-green` | `#00e676` | Buy/positive signals |
| `--bb-red` | `#ff1744` | Sell/negative signals |

---

### Code Walk-Through

#### `client/src/index.css` (All 145 lines)

**Lines 1-3**: Tailwind directives. `@tailwind base` injects a CSS reset. `@tailwind components` makes component classes available. `@tailwind utilities` injects utility classes.

**Lines 6-47**: Root-level CSS custom properties. The `--background`, `--foreground`, etc. variables are shadcn/ui conventions (HSL format). The `--bb-*` variables are the Bloomberg theme variables.

**Lines 72-90**: Base HTML styles. `html, body, #root { height: 100%; overflow: hidden; }` — this makes the app fill the full viewport. The `overflow: hidden` on body prevents scrollbars on the outer document (the inner panels scroll independently).

**Lines 92-106**: Custom scrollbar styling for WebKit browsers (Chrome, Edge, Safari). The narrow 6px scrollbar with dark colors matches the Bloomberg aesthetic.

**Lines 108-117**: The `scanline` keyframe animation is defined but not currently applied — it is there for future use if you want a retro CRT scanline effect.

**Lines 115-125**: `.bb-glow`, `.bb-glow-green`, `.bb-glow-red` — text shadow effects that create a neon glow appearance.

#### `tailwind.config.ts`

Open this file. Notice the `content` array specifies which files Tailwind scans for class names. Tailwind only generates CSS for classes it actually finds in your source files (tree-shaking at the CSS level).

---

### Hands-On Exercise

**Change the accent color from amber to blue.**

1. Open `client/src/index.css`.
2. Find `--bb-amber: #ff9800;` on line 37.
3. Change it to `--bb-amber: #2196f3;` (Material Design Blue 500).
4. Also change `--bb-amber-dim: #b36b00;` to `--bb-amber-dim: #1565c0;`.
5. Save and observe the app update live (HMR will refresh the styles without a full page reload).

Everything that uses `var(--bb-amber)` will immediately turn blue — the header glow, the input box, the RUN button, all amber accents. Revert back to `#ff9800` when done.

**Bonus exercise**: Add a pulsing animation to the "RUN" button when `loading` is true.

In `index.css`:
```css
@keyframes pulse-border {
  0%   { box-shadow: 0 0 0 0 rgba(255, 152, 0, 0.4); }
  70%  { box-shadow: 0 0 0 6px rgba(255, 152, 0, 0); }
  100% { box-shadow: 0 0 0 0 rgba(255, 152, 0, 0); }
}
.btn-loading { animation: pulse-border 1s ease-in-out infinite; }
```

In `Terminal.tsx`, find the RUN button (around line 202) and add the class conditionally:
```jsx
className={loading ? "btn-loading" : ""}
```

---

### Checkpoint

- What is a CSS custom property (variable)? How do you define one? How do you use one?
- What is Flexbox? What do `flexDirection`, `justifyContent`, and `alignItems` control?
- What does `display: flex` with `flex: "1 1 auto"` on a child mean?
- What is the difference between inline styles (`style={{}}`) and Tailwind class names?
- In hex color notation, what does `#ff980040` mean? What is the `40` part?
- What does `overflow: hidden` on the body element accomplish?

---

### Resources

- MDN: CSS Custom Properties — https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties
- MDN: Flexbox — https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox
- CSS-Tricks: A Complete Guide to Flexbox — https://css-tricks.com/snippets/css/a-guide-to-flexbox/
- Tailwind CSS Documentation — https://tailwindcss.com/docs

---

## Module 9: Build Systems & Tooling

**Goal**: Understand how TypeScript source code is transformed into a running application, and how development and production modes differ.

---

### Theory

#### The Problem: Browsers Don't Understand TypeScript

Browsers run JavaScript, not TypeScript. They also have no concept of `import` from modules that are not fully resolved URLs. They cannot use Tailwind utility classes unless the CSS is pre-generated. Something needs to transform the source code into browser-runnable code.

For this app, there are two separate build pipelines:
1. **Client** (React app): handled by **Vite**.
2. **Server** (Express app): handled by **tsx** (dev) or **esbuild** (prod).

#### Development Mode: tsx + Vite Dev Server

When you run `npm run dev`:

```
npm run dev
  → tsx server/index.ts
      → starts Express server on port 5000
      → imports server/vite.ts
          → createViteDevMiddleware()
              → starts Vite dev server internally
              → attaches it as Express middleware
```

Vite's dev server:
- Serves `client/src/main.tsx` (transformed on-the-fly to JavaScript).
- Does **not** bundle files. Each file is served separately as an ES Module.
- Supports **HMR (Hot Module Replacement)**: when you save a file, only the changed module is sent to the browser. The browser replaces just that module without a full page reload. State is preserved.

`tsx` (TypeScript Execute) is a thin wrapper around Node.js that strips TypeScript types on-the-fly using esbuild. It is fast — compilation is essentially instant.

#### Production Mode: Vite Build + esbuild

When you run `npm run build`:

**Step 1: Vite builds the client**
```
vite build
  → reads client/src/main.tsx as entry point
  → traverses all imports recursively
  → bundles everything into:
      dist/public/assets/index-[hash].js    (all JS, ~500KB minified)
      dist/public/assets/index-[hash].css   (all CSS)
      dist/public/index.html                (with hashed asset URLs)
```

The hash in filenames (e.g., `index-a1b2c3d4.js`) is a content hash. If the file content does not change between builds, the hash stays the same — enabling aggressive browser caching.

**Step 2: esbuild compiles the server**
```
esbuild server/index.ts
  → bundles into dist/index.cjs
  → CommonJS format (for Node.js compatibility)
  → includes all server dependencies except node_modules
```

The resulting `dist/index.cjs` is a single file containing all server code. It is run with `node dist/index.cjs`.

#### Bundle vs Unbundled

**Development (unbundled)**: Each file is a separate request. 50 source files → 50 HTTP requests. This is fine in development because:
- Files are served from localhost (no latency).
- Each changed file can be individually hot-replaced without invalidating others.

**Production (bundled)**: All files merged into one. 50 source files → 1 HTTP request. This is necessary in production because:
- Fewer HTTP requests = faster initial load.
- The bundler can minify (remove whitespace, shorten variable names) and tree-shake (remove unused code).
- Hashed filenames enable perfect browser caching.

---

### Code Walk-Through

#### `vite.config.ts` (27 lines)

```typescript
export default defineConfig({
  plugins: [react()],                    // JSX transformation, HMR runtime
  resolve: {
    alias: {
      "@": path.resolve(..., "client", "src"),  // @ → client/src
      "@shared": path.resolve(..., "shared"),   // @shared → shared
    },
  },
  root: path.resolve(..., "client"),     // root of the client app
  base: "./",                            // relative asset URLs (for non-root deployments)
  build: {
    outDir: path.resolve(..., "dist/public"),  // output directory
    emptyOutDir: true,                         // clear output before each build
  },
});
```

The `alias` configuration is why you can write `import { OHLCV } from "@/lib/indicators"` instead of `import { OHLCV } from "../../lib/indicators"`. The alias is resolved at build time.

#### `tsconfig.json` (23 lines)

Key settings:
- `"noEmit": true` — TypeScript compiler only type-checks; it does not produce output files. Actual compilation is handled by Vite/esbuild.
- `"strict": true` — enables all strict type checking options. Catches common bugs at compile time.
- `"moduleResolution": "bundler"` — tells TypeScript to resolve modules the way bundlers do (same as how Vite resolves them), so TypeScript type checking matches build behavior.
- `"jsx": "preserve"` — leave JSX as-is; Vite's React plugin handles the JSX transformation.
- `"paths"` — the TypeScript equivalent of the `alias` in `vite.config.ts`. Both must be in sync for type checking to match build behavior.

---

### Hands-On Exercise

**Examine the production build output.**

```bash
npm run build
```

After the build completes:

```bash
ls dist/
ls dist/public/
ls dist/public/assets/
```

Observe:
- `dist/index.cjs` — the server bundle. Check its size: `wc -c dist/index.cjs`.
- `dist/public/index.html` — the HTML entry point. Open it and notice the `<script>` tag with a hashed filename.
- `dist/public/assets/index-*.js` — the client bundle. Check its size.

Now run the production server:
```bash
npm run start
```

Visit `http://localhost:5000`. It should work identically to dev mode, but:
- The Network tab shows one JS file (bundled) instead of many.
- No Vite dev server running — just Express serving static files from `dist/public`.
- No HMR — changes to source files are not reflected without rebuilding.

**Compare bundle sizes:**
- Unbundled source: `client/src/` contains ~10 TypeScript files. `client/src/lib/indicators.ts` alone is ~800 lines.
- Bundled output: one `.js` file containing all of that plus React, Recharts, and every other dependency, minified.

Try to open the minified `.js` file and search for "RSI" — you might find it depending on whether the minifier renamed it.

---

### Checkpoint

- What does `tsx` do? Why is it used instead of `node` for development?
- What is Hot Module Replacement (HMR) and why does it speed up development?
- What is the difference between the development and production build?
- What is "tree shaking"? Why does it reduce bundle size?
- What is a content hash in a filename like `index-a1b2c3d4.js`? Why is it important?
- What does `"noEmit": true` in `tsconfig.json` mean?

---

### Resources

- Vite Documentation — https://vite.dev/guide/
- esbuild Documentation — https://esbuild.github.io/
- TypeScript tsconfig Reference — https://www.typescriptlang.org/tsconfig
- MDN: JavaScript Modules — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules

---

## Module 10: Routing & Single-Page Applications (SPA)

**Goal**: Understand how URL-based navigation works in a React app without full page reloads.

---

### Theory

#### Traditional Web Routing vs SPA Routing

**Traditional (Multi-Page Application):**
```
User clicks a link to /about
  → Browser makes GET /about request to server
  → Server returns a new HTML page
  → Browser discards current page, loads new page
  → All JavaScript state is lost
```

**Single-Page Application:**
```
User clicks a link to #/about
  → Browser does NOT make a request to the server
  → JavaScript intercepts the URL change
  → React renders the /about component instead of the / component
  → All other JavaScript state is preserved
```

An SPA loads the HTML once, then uses JavaScript to swap out the visible content as the URL changes. This gives instant navigation and preserves application state.

#### Hash Routing

Hash routing uses the URL fragment (the `#` part) for navigation:
- `http://localhost:5000/#/` — home route
- `http://localhost:5000/#/about` — about route

The fragment is never sent to the server. The server always receives a request for `/`, regardless of what comes after the `#`. This is why hash routing requires no special server configuration — the server always serves the same `index.html`, and the React app reads the hash to determine which component to render.

**Why hash routing here?** This app uses hash routing (`useHashLocation` from wouter) because it is simpler to deploy. With history-mode routing (no hash), you need server-side catch-all configuration (serving `index.html` for any URL the server does not recognize). Hash routing works on any static file host.

Note: `server/static.ts` line 16 does implement a catch-all for production (`app.use("/{*path}", ...)`), which would support history mode too. Hash routing is just the safer choice.

#### wouter

wouter is a small (1.5KB) routing library for React. It is similar to React Router but much simpler:

```typescript
import { Router, Route } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";

<Router hook={useHashLocation}>
  <Route path="/" component={Terminal} />
  <Route path="/about" component={About} />
</Router>
```

`Router` provides routing context to all child components. `Route` renders its `component` only when `path` matches the current URL.

---

### Code Walk-Through

#### `client/src/main.tsx` (9 lines)

```typescript
if (!window.location.hash) {
  window.location.hash = "#/";
}
```

If the URL has no hash (e.g., user navigated directly to `http://localhost:5000`), set it to `#/`. This ensures the router starts at the root route rather than an empty hash.

#### `client/src/App.tsx` (13 lines)

```typescript
<Router hook={useHashLocation}>
  <Route path="/" component={Terminal} />
</Router>
```

The `hook={useHashLocation}` parameter tells wouter to use hash-based URL reading. Without this, wouter defaults to history mode.

Currently there is only one route. As you add features (e.g., a `/settings` page), you add more `Route` components here.

#### `server/static.ts` (19 lines)

```typescript
app.use("/{*path}", (_req, res) => {
  res.sendFile(path.resolve(distPath, "index.html"));
});
```

This catch-all route ensures that any URL the server does not recognize (after the API routes) returns `index.html`. This supports browser history navigation — if a user bookmarks `http://example.com/settings` and opens it directly, the server serves `index.html`, and the React router then renders the settings page client-side.

---

### Hands-On Exercise

**Add a second route: `/about`.**

1. Create a new file `client/src/pages/About.tsx`:

```typescript
export default function About() {
  return (
    <div style={{
      height: "100dvh",
      background: "#0a0e14",
      color: "#c8d0d8",
      fontFamily: "monospace",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "column",
      gap: 16,
    }}>
      <h1 style={{ color: "#ff9800", fontSize: 24 }}>TA TERMINAL</h1>
      <p>50 technical indicators. Real-time Yahoo Finance data.</p>
      <p>Built with React, Express, and TypeScript.</p>
      <a href="#/" style={{ color: "#448aff" }}>← Back to Terminal</a>
    </div>
  );
}
```

2. Register the route in `client/src/App.tsx`:

```typescript
import { Router, Route } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import Terminal from "./pages/Terminal";
import About from "./pages/About";

function App() {
  return (
    <Router hook={useHashLocation}>
      <Route path="/" component={Terminal} />
      <Route path="/about" component={About} />
    </Router>
  );
}

export default App;
```

3. Add a link to the About page in `Terminal.tsx`'s header (near the clock display):

```typescript
<a href="#/about" style={{ color: "#5a6a7a", fontSize: 9, textDecoration: "none" }}>
  ABOUT
</a>
```

4. Navigate to `http://localhost:5000/#/about` to verify the new route works.

---

### Checkpoint

- What is the difference between a multi-page application and a single-page application?
- Why is hash routing simpler than history routing?
- What does the `#` in `http://localhost:5000/#/about` do? Does the server see it?
- What does the catch-all route in `server/static.ts` do and why is it needed?
- In `client/src/main.tsx`, why do we set `window.location.hash = "#/"` on startup?

---

### Resources

- wouter Documentation — https://github.com/molefrog/wouter
- MDN: URL Fragment — https://developer.mozilla.org/en-US/docs/Web/API/URL/hash
- HTML5 History API — https://developer.mozilla.org/en-US/docs/Web/API/History_API

---

## Module 11: External APIs & Data Fetching

**Goal**: Understand how to consume third-party REST APIs and design resilient fallback strategies.

---

### Theory

#### REST APIs

REST (Representational State Transfer) is a design style for APIs using HTTP:
- Resources are identified by URLs: `/users/123`, `/stocks/AAPL`
- Use HTTP methods for CRUD: GET (read), POST (create), PUT (update), DELETE (delete)
- Data is exchanged as JSON
- Stateless: each request contains all the information the server needs

The Yahoo Finance API this app uses is a REST API:
```
GET https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=2y&interval=1d
```

This is a free, public, undocumented API used by millions of apps. No API key is required.

#### Navigating Nested JSON Responses

Real-world APIs rarely return flat JSON. Yahoo Finance returns:

```json
{
  "chart": {
    "result": [
      {
        "timestamp": [1609459200, 1609545600, ...],
        "indicators": {
          "quote": [
            {
              "open": [130.28, 129.20, ...],
              "high": [130.90, 130.60, ...],
              "low":  [128.43, 128.90, ...],
              "close": [129.41, 131.01, ...],
              "volume": [142194000, 97489200, ...]
            }
          ]
        }
      }
    ],
    "error": null
  }
}
```

In `server/routes.ts` lines 58-70:
```typescript
const result = json?.chart?.result?.[0];  // optional chaining for safety
const quote = result.indicators?.quote?.[0] || {};
const closes = quote.close || [];
```

The `?.` optional chaining operator returns `undefined` if any property in the chain is null/undefined, instead of throwing `TypeError: Cannot read property 'result' of undefined`. This is essential when navigating deeply nested JSON from external APIs.

#### Fallback Strategies

External APIs fail. Network issues, rate limiting, API changes, scheduled maintenance — all are inevitable. A resilient application handles failures gracefully.

This app's strategy:
1. **Try** Yahoo Finance first.
2. If Yahoo fails (any exception), **fall back** to deterministic mock data.
3. **Tell the user** which data source was used (via the `source` field in the response).

The mock data generator in `server/routes.ts` lines 103-143 is deterministic — the same symbol always produces the same sequence because the random number generator is seeded by the ticker symbol:

```typescript
let seed = 0;
for (let i = 0; i < symbol.length; i++)
  seed += symbol.charCodeAt(i) * (i + 1);
const rng = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;  // LCG algorithm
  return seed / 0x7fffffff;
};
```

This is a Linear Congruential Generator (LCG) — the same RNG algorithm from `stdlib`'s `rand()` function. Using a symbol-based seed means AAPL always generates the same mock data, making the fallback predictable and testable.

#### Timeouts

Network requests without timeouts can hang indefinitely. In `server/routes.ts` lines 40-43:

```typescript
req.setTimeout(15000, () => {
  req.destroy();
  reject(new Error("Yahoo Finance request timed out"));
});
```

The 15-second timeout destroys the request and rejects the promise if Yahoo Finance does not respond. Without this, a slow API could make the user wait forever.

---

### Code Walk-Through

#### `server/routes.ts` — The Full Error Flow (Lines 172-194)

```typescript
for (const symbol of symbols) {
  try {
    const data = await fetchOHLCVForSymbol(symbol);
    if (data.length === 0) {
      errors.push(`No data returned for ${symbol}`);
    } else {
      result[symbol] = data;  // success: real Yahoo Finance data
    }
  } catch (err: any) {
    // failure: Yahoo Finance unreachable, rate-limited, symbol not found, etc.
    console.error(`Yahoo Finance error for ${symbol}:`, err?.message);
    result[symbol] = generateMockOHLCV(symbol);  // fall back
    errors.push(`${symbol}: Yahoo Finance unavailable, using simulated data`);
    source = "mixed";  // at least one symbol used mock data
  }
}

// If ALL symbols failed, mark everything as mock
if (errors.length === symbols.length) {
  source = "mock";
}
```

Notice:
- Per-symbol try/catch: one bad symbol does not fail the entire request.
- Partial success is supported: if AAPL succeeds and NVDA fails, you still get AAPL real data and NVDA mock data.
- The `source` field communicates data quality to the client.

---

### Hands-On Exercise

**Test the fallback behavior.**

1. In `server/routes.ts`, temporarily break the Yahoo Finance URL:
   ```typescript
   // Change this line:
   const url = `https://query1.finance.yahoo.com/v8/finance/chart/...`;
   // To:
   const url = `https://BROKEN-URL-DOES-NOT-EXIST.com/v8/finance/chart/...`;
   ```

2. Run `npm run dev` and analyze AAPL.

3. Notice:
   - The app still returns data (mock data).
   - The data source indicator shows "mock" or "mixed".
   - The error message appears warning about simulated data.

4. Revert the URL change.

**Exercise 2: Call the API directly.**

Open a terminal:
```bash
curl "http://localhost:5000/api/ohlcv?symbols=AAPL" | python -m json.tool | head -50
```

(Or paste the URL in your browser.) Examine the structure: `data.AAPL` is an array of objects with `date`, `open`, `high`, `low`, `close`, `volume`.

Count the rows: how many trading days of data does Yahoo return for `range=2y`?

---

### Checkpoint

- What does "REST API" mean? What are the key conventions?
- What does the `?.` optional chaining operator do? Why is it useful for navigating API responses?
- What is the mock data fallback strategy in this app? Why is the mock data deterministic?
- What happens if only 2 out of 3 requested symbols fail Yahoo Finance? What does the server return?
- Why does the server have a 15-second timeout on Yahoo Finance requests?

---

### Resources

- MDN: Optional Chaining (?.) — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining
- Wikipedia: Linear Congruential Generator — https://en.wikipedia.org/wiki/Linear_congruential_generator
- Yahoo Finance API (community documentation) — https://github.com/ranaroussi/yfinance

---

## Module 12: State Management & Data Flow

**Goal**: Master the patterns React uses to manage and flow data through a component tree.

---

### Theory

#### State Lives at the Top

In React, state should live in the highest component that needs it. All components that need access to a piece of state should be descendants of the component that owns that state.

In this app, all state lives in `Terminal` (the only page component). This is the simplest case — a single component owns and manages everything. In larger apps, you would lift state into a context or use a state management library (Zustand, Redux, etc.).

#### State Flow Pattern

```
Terminal (owns all state)
  ├── inputValue, setInputValue
  ├── analyses, setAnalyses
  ├── loading, setLoading
  ├── activeCategory, setActiveCategory
  ├── clock, setClock
  └── ...

  Passes data down via props:
  ├── <SignalBadge signal={analysis.overallSignal} />
  ├── <TrendArrow trend={indicator.trend} />
  └── <CategoryTag category={indicator.category} />
```

Data flows **down** (parent to child via props). Events flow **up** (child calls a function passed as a prop from parent).

#### Derived State vs Stored State

Not everything needs to be in `useState`. Derived values can be computed during render:

```typescript
// Stored in state (changes over time via user interaction)
const [analyses, setAnalyses] = useState<StockAnalysis[]>([]);
const [activeCategory, setActiveCategory] = useState<string | null>(null);

// Derived from state (computed on every render)
const filteredIndicators = (indicators: IndicatorResult[]) => {
  if (!activeCategory) return indicators;
  return indicators.filter(i => i.category === activeCategory);
};
```

`filteredIndicators` is not state — it is a function computed from `analyses` and `activeCategory`. React will re-compute it on every render. Since it is a pure function, this is safe and efficient.

**Rule of thumb**: Only store in state what you cannot compute from other state.

#### The useCallback Pattern

`useCallback` prevents function recreation on every render:

```typescript
const doAnalysis = useCallback(async (syms: string[]) => {
  // ... expensive function body
}, []);  // empty deps: only created once
```

Without `useCallback`, `doAnalysis` would be a new function object on every render. This matters when:
1. The function is passed as a prop to a child component (would cause unnecessary re-renders of the child).
2. The function is in a `useEffect` dependency array (would cause the effect to re-run unnecessarily).

The empty dependency array `[]` means "create this function once and never recreate it." This is safe here because `doAnalysis` uses no state from the component — it only calls `setAnalyses`, `setLoading`, etc., which are stable references.

---

### Code Walk-Through

#### `client/src/pages/Terminal.tsx` — `handleRun()` (Lines 138-143)

```typescript
const handleRun = useCallback(() => {
  const parsed = inputValue.toUpperCase()
    .split(/[,\s]+/)              // split on commas or whitespace
    .map(s => s.trim())           // trim each symbol
    .filter(s => s.length > 0 && /^[A-Z.]{1,10}$/.test(s))  // validate
    .slice(0, 5);                 // max 5 symbols
  if (parsed.length === 0) return;
  doAnalysis(parsed);
}, [inputValue, doAnalysis]);  // depends on inputValue
```

This function has `inputValue` in its dependency array because it reads `inputValue`. This means `handleRun` is recreated every time `inputValue` changes (every keystroke). That is fine — the function is small.

The regex `/^[A-Z.]{1,10}$/` validates ticker symbols: uppercase letters, dots (for symbols like `BRK.A`), 1-10 characters. The `.` inside `[]` is a literal dot, not "any character".

#### `client/src/pages/Terminal.tsx` — `filteredIndicators()` (Lines 145-148)

```typescript
const filteredIndicators = (indicators: IndicatorResult[]) => {
  if (!activeCategory) return indicators;
  return indicators.filter(i => i.category === activeCategory);
};
```

This is called inline in the JSX for each stock's indicator table. `activeCategory` comes from the state above — clicking a category button calls `setActiveCategory(cat)`, which triggers a re-render, which makes this function return a filtered array for that category.

---

### Hands-On Exercise

**Extract the clock into its own component.**

This exercise practices the "lifting state up" pattern in reverse — moving a self-contained piece of state down into its own component.

Create a new component at the top of `Terminal.tsx` (above the `Terminal` function):

```typescript
function LiveClock() {
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = clock.toLocaleTimeString("en-US", { hour12: false });
  const dateStr = clock.toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric"
  });

  return (
    <div style={{ textAlign: "right", fontSize: 9, color: "#5a6a7a", lineHeight: 1.4 }}>
      <div style={{ color: "#c8d0d8", fontWeight: 600 }}>{timeStr}</div>
      <div>{dateStr}</div>
    </div>
  );
}
```

Then in the main `Terminal` function:
1. Remove `const [clock, setClock] = useState(new Date())` from state.
2. Remove the clock `useEffect`.
3. Remove `const timeStr = ...` and `const dateStr = ...`.
4. Replace the clock JSX in the header with `<LiveClock />`.

The clock is now self-contained. The parent `Terminal` component no longer needs to know about time at all.

---

### Checkpoint

- Where should state live in a React component tree?
- What is "lifting state up"? When would you do it?
- What is derived state? Give an example from this codebase.
- What does the dependency array in `useCallback` do?
- Why does `handleRun` have `inputValue` in its dependency array but `doAnalysis` has an empty `[]`?
- What is the difference between `useCallback` and calling a function directly?

---

### Resources

- React: Sharing State Between Components — https://react.dev/learn/sharing-state-between-components
- React: useCallback — https://react.dev/reference/react/useCallback
- React: Preserving and Resetting State — https://react.dev/learn/preserving-and-resetting-state

---

## Module 13: Error Handling & Resilience

**Goal**: Understand how this app handles failures at every layer and provide a good user experience even when things go wrong.

---

### Theory

#### Errors at Every Layer

A resilient application handles errors at every layer:

| Layer | Error Type | Handling Strategy |
|-------|------------|-------------------|
| Network | Timeout, DNS failure | `try/catch` around `fetch()`, show error message |
| HTTP | 4xx, 5xx status codes | `throwIfResNotOk()` converts to exceptions |
| API | Invalid data, unknown symbol | Per-symbol `try/catch`, mock data fallback |
| Computation | NaN, division by zero | Per-indicator `try/catch`, indicator skipped |
| UI | Missing data | Conditional rendering, fallback UI |

#### Client-Side Error Handling

In `Terminal.tsx`, `doAnalysis()` wraps everything in `try/catch/finally`:

```typescript
try {
  // All the async work
  const response = await apiRequest(...);
  // ... process data ...
  setAnalyses(results);
} catch (err: any) {
  setError(err?.message || "Failed to fetch market data");
} finally {
  setLoading(false);  // ALWAYS clear loading, even on error
}
```

The `finally` block is critical. Without it, an error would leave `loading: true` forever, and the user would see a spinner that never goes away.

#### Server-Side Error Handling

In `server/routes.ts`, error handling is nested:

1. **Per-symbol level** (lines 173-189): Each symbol has its own try/catch. One bad symbol does not fail others.
2. **Route level** (lines 152-214): The outer try/catch catches any unexpected error and returns a 500 response.
3. **Global level** (`server/index.ts` lines 65-76): Express's error handler catches any unhandled exception from any route.

#### Communicating Data Quality to the User

The `source` field in the API response (`"yahoo"`, `"mock"`, or `"mixed"`) is displayed in the UI. This is crucial for a data analysis tool — users need to know whether they are seeing real market data or simulated data.

In `Terminal.tsx`, find where `dataSource` state is displayed in the header. It shows a colored indicator:
- "LIVE" in green = real Yahoo Finance data
- "MOCK" in amber = simulated data (Yahoo Finance unavailable)

#### Indicator-Level Error Handling

Each of the 50 indicators is wrapped in:
```typescript
try { (() => { /* indicator code */ })(); } catch(e) { /* silent */ }
```

Why silently swallow errors here? Because:
1. If one indicator fails due to edge-case data (e.g., all zero volume days), the other 49 should still work.
2. Indicators are informational — a missing indicator is not a catastrophic failure.
3. The `catch` could log the error to a monitoring service in production.

In a production system, you would replace `/* silent */` with something like:
```typescript
} catch(e) {
  console.warn(`Indicator ${id} failed:`, e);
  // or: sendToErrorMonitoring(e);
}
```

---

### Hands-On Exercise

**Observe fallback behavior.**

1. Disconnect your internet connection (turn off WiFi or ethernet).
2. Run `npm run dev` if it is not already running (the server itself still runs fine without internet).
3. Open `http://localhost:5000` and analyze `AAPL`.
4. Observe:
   - The loading spinner appears for ~15 seconds (the Yahoo Finance timeout).
   - Then results appear, but sourced from mock data.
   - The data source indicator shows "MOCK".
   - An error message may appear: "AAPL: Yahoo Finance unavailable, using simulated data".

**Exercise 2: Make an invalid request.**

Navigate to `http://localhost:5000/api/ohlcv?symbols=!!!` in your browser. The `!!!` fails the regex filter. Observe the 400 error response.

**Exercise 3: Add input validation feedback.**

In `handleRun()`, add a user-visible error when no valid symbols are entered:

```typescript
const handleRun = useCallback(() => {
  const parsed = inputValue.toUpperCase()
    .split(/[,\s]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0 && /^[A-Z.]{1,10}$/.test(s))
    .slice(0, 5);

  if (parsed.length === 0) {
    setError("Please enter at least one valid stock symbol (e.g., AAPL, NVDA)");
    return;
  }

  setError(null);  // Clear previous errors
  doAnalysis(parsed);
}, [inputValue, doAnalysis]);
```

---

### Checkpoint

- Why does `doAnalysis()` have a `finally` block? What would break without it?
- Why does the server use per-symbol try/catch instead of one outer try/catch for all symbols?
- Why are indicator errors silently caught rather than displayed to the user?
- What is the `source` field in the API response and why does it matter?
- What is the difference between a 400 error and a 500 error? Which indicates a client mistake and which indicates a server mistake?

---

### Resources

- MDN: try...catch...finally — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch
- Express Error Handling — https://expressjs.com/en/guide/error-handling.html
- JavaScript Error types — https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error

---

## Module 14: Performance & Optimization

**Goal**: Understand the performance patterns used in this codebase and how to reason about web app performance.

---

### Theory

#### Where Time Is Spent

For this app, there are three distinct performance domains:

1. **Network**: Fetching ~500 rows × 6 fields from Yahoo Finance (~50KB JSON).
2. **Computation**: Running 50 indicator calculations over ~500 data points each.
3. **Rendering**: React updating the DOM with ~50 indicator rows per stock.

Each has different optimization strategies.

#### Pre-Computing Shared Values

In `indicators.ts` lines 151-166:

```typescript
// Pre-compute commonly used values
const sma5   = sma(closes, 5);
const sma10  = sma(closes, 10);
const sma20  = sma(closes, 20);
const sma50  = sma(closes, 50);
const sma100 = sma(closes, 100);
const sma200 = sma(closes, 200);
const ema5   = ema(closes, 5);
const ema12  = ema(closes, 12);
// ...
```

If these were computed inside each indicator function, we would compute `sma20` multiple times (it is used by Bollinger Bands, by price-vs-SMA20, etc.). Pre-computing them once and sharing the arrays is a classic algorithmic optimization: compute once, use many times.

#### React Query's `staleTime: Infinity`

In `queryClient.ts` line 49:
```typescript
staleTime: Infinity,
```

"Stale time" is how long React Query considers cached data fresh. `Infinity` means "forever" — data is never considered stale. Combined with `refetchOnWindowFocus: false`, this means once data is fetched, React Query will never automatically re-fetch it. This prevents unnecessary network requests when the user switches browser tabs and comes back.

#### contentVisibility: auto

In `Terminal.tsx`, indicator panels use CSS `contentVisibility: "auto"`:

```jsx
<div style={{ contentVisibility: "auto", containIntrinsicSize: "0 200px" }}>
  {/* indicator rows */}
</div>
```

`contentVisibility: "auto"` is a CSS performance optimization. It tells the browser: "if this element is off-screen, skip rendering it entirely." Combined with `containIntrinsicSize` (which gives the browser an estimated height so layout still works), this can drastically reduce paint time for long lists.

Without this, the browser renders all 50 × (number of stocks) indicator rows on every frame. With it, only the visible rows are rendered.

#### useCallback for Stable References

As covered in Module 12, `useCallback` prevents unnecessary function recreations. The key benefit for performance is preventing "unnecessary re-renders" — if a child component receives the same props (including function props), React can skip re-rendering it.

For this app (single-page with no deep component trees), `useCallback` is more about correctness (`useEffect` dependencies) than performance. But in larger apps with many components, it becomes critical.

---

### Code Walk-Through

#### Measurement: Using the Performance Tab

The most important performance tool is the browser's built-in Performance profiler:

1. Open DevTools → Performance tab.
2. Click the record button (circle).
3. Click RUN in the app.
4. Click stop (square) after the results appear.
5. Examine the flame chart.

Key things to look for:
- The `doAnalysis` function in the "Main" thread row.
- How long `computeAllIndicators` takes (should be 5-50ms for 500 data points).
- Whether React's rendering phase (reconciliation) is significant.
- Whether the `fetch` appears as a network request in the correct layer.

#### Identifying the Bottleneck

For a typical AAPL analysis with real data:
- Network: ~200-2000ms (Yahoo Finance response time, internet dependent)
- Computation: ~5-20ms (JavaScript math is fast for 500 data points × 50 indicators)
- React render: ~2-10ms

The network is overwhelmingly the bottleneck. Optimizing the JavaScript computation would yield negligible improvement. This is a common lesson: **measure first, optimize second**.

---

### Hands-On Exercise

**Profile an analysis run.**

1. Open DevTools Performance tab.
2. Start recording.
3. Click RUN in the app.
4. Stop recording after results appear.
5. Find the `doAnalysis` call in the timeline. Look for the yellow (JavaScript) blocks.
6. Identify: how long did `computeAllIndicators` take vs. the idle time waiting for the network?

**Exercise 2: Measure `computeAllIndicators` directly.**

Add a timing wrapper around `computeAllIndicators` in `doAnalysis()`:

```typescript
const t0 = performance.now();
const indicators = computeAllIndicators(data);
const t1 = performance.now();
console.log(`[PERF] computeAllIndicators(${key}): ${(t1 - t0).toFixed(2)}ms`);
```

Compare this to the total time from clicking RUN to seeing results. What percentage of the total time is JavaScript computation vs. network?

---

### Checkpoint

- Why are `sma20`, `ema12`, etc. computed before the 50-indicator loop instead of inside each indicator?
- What does `contentVisibility: "auto"` do? Why does it improve rendering performance?
- What does `staleTime: Infinity` in React Query prevent?
- For this app, which is typically the biggest performance bottleneck: network, computation, or rendering?
- What tool would you use to measure where time is being spent in a web application?

---

### Resources

- MDN: contentVisibility — https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility
- Chrome DevTools: Performance — https://developer.chrome.com/docs/devtools/performance
- React: useCallback — https://react.dev/reference/react/useCallback
- Web Performance — https://developer.mozilla.org/en-US/docs/Web/Performance

---

## Module 15: Capstone Project

**Goal**: Apply everything you have learned by extending the Bloomberg Terminal app with a substantial new feature.

---

### You Are Ready

After completing Modules 0-14, you can:
- Read and understand the entire codebase from any starting point.
- Add new Express routes and middleware.
- Create new React components with state and effects.
- Fetch data from external APIs with proper error handling.
- Implement numerical algorithms in TypeScript.
- Modify the Bloomberg theme and styling.
- Build and run both development and production modes.

Choose one or more capstone projects from the list below. They range from frontend-focused to full-stack and are designed to exercise different parts of the stack.

---

### Project 1: Candlestick Chart

**Difficulty**: Medium | **Skills**: React, Recharts, data visualization

Add a price chart for each analyzed stock. Recharts is already installed in `package.json`.

**What to build**: An OHLC/candlestick-style chart showing the last 60 days of price data with volume bars, rendered below the indicator table for each stock.

**Key steps**:
1. Read the Recharts documentation: https://recharts.org/en-US/api
2. Use `ComposedChart` with `Bar` for volume and `Line` for close price (or `Candlestick` if available).
3. Use the `data` array from `StockAnalysis.indicators` — wait, actually you need the raw OHLCV data. You will need to thread `OHLCVData[]` through the `StockAnalysis` interface (add it as a field).
4. Style with the Bloomberg color palette: amber line, dark background, muted grid lines.

**Files to modify**: `client/src/pages/Terminal.tsx` (add chart component, update `StockAnalysis` interface).

---

### Project 2: Watchlist with localStorage

**Difficulty**: Easy-Medium | **Skills**: React, browser storage, state management

Let users save favorite symbols to a watchlist that persists between sessions.

**What to build**: A watchlist sidebar or section that saves up to 10 symbols to `localStorage`. One-click "analyze watchlist" button to run all saved symbols at once.

**Key steps**:
1. Use `localStorage.getItem` and `localStorage.setItem` for persistence.
2. Create a `useWatchlist` custom hook that manages the stored list:
   ```typescript
   function useWatchlist() {
     const [watchlist, setWatchlist] = useState<string[]>(() => {
       // Read initial value from localStorage
       const stored = localStorage.getItem("watchlist");
       return stored ? JSON.parse(stored) : [];
     });

     const addSymbol = (symbol: string) => {
       const next = [...watchlist, symbol].slice(0, 10);
       setWatchlist(next);
       localStorage.setItem("watchlist", JSON.stringify(next));
     };

     const removeSymbol = (symbol: string) => {
       const next = watchlist.filter(s => s !== symbol);
       setWatchlist(next);
       localStorage.setItem("watchlist", JSON.stringify(next));
     };

     return { watchlist, addSymbol, removeSymbol };
   }
   ```
3. Add "Add to watchlist" buttons next to each analyzed stock.
4. Add "Analyze All" button that calls `doAnalysis(watchlist)`.

**Files to modify**: `client/src/pages/Terminal.tsx`.

---

### Project 3: New Technical Indicator — Fibonacci Retracements

**Difficulty**: Medium | **Skills**: TypeScript, financial math, data display

Add a 51st indicator: Fibonacci Retracement levels.

**What to build**: Compute the Fibonacci retracement levels (23.6%, 38.2%, 50%, 61.8%, 78.6%) based on the 52-week high and low. Signal: BUY if price is near the 61.8% retracement (strong support), SELL if near the 23.6% level (strong resistance).

**Math**:
```
52-week high H, low L, current price P

Level 0%    = H
Level 23.6% = H - 0.236 × (H - L)
Level 38.2% = H - 0.382 × (H - L)
Level 50.0% = H - 0.500 × (H - L)
Level 61.8% = H - 0.618 × (H - L)
Level 78.6% = H - 0.786 × (H - L)
Level 100%  = L
```

**Key steps**:
1. Open `client/src/lib/indicators.ts`.
2. After indicator 50, add indicator 51 following the same IIFE pattern.
3. Compute H and L from the last 252 trading days (1 year ≈ 252 trading days).
4. Determine which Fibonacci level the current price is closest to.
5. Generate a signal based on position relative to key levels.
6. The `details` field can show all the levels.

**Files to modify**: `client/src/lib/indicators.ts`.

---

### Project 4: Export Analysis as CSV

**Difficulty**: Easy | **Skills**: JavaScript, file APIs, data formatting

Add a "Download CSV" button that exports the indicator table for a stock.

**What to build**: A button on each StockAnalysis panel that triggers a CSV file download.

**Key steps**:
1. Create a function `exportToCSV(analysis: StockAnalysis)`:
   ```typescript
   function exportToCSV(analysis: StockAnalysis) {
     const headers = ["Indicator", "Short Name", "Category", "Value", "Signal", "Trend"];
     const rows = analysis.indicators.map(ind => [
       ind.name,
       ind.shortName,
       ind.category,
       ind.value,
       ind.signal,
       ind.trend,
     ]);

     const csvContent = [
       headers.join(","),
       ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
     ].join("\n");

     const blob = new Blob([csvContent], { type: "text/csv" });
     const url = URL.createObjectURL(blob);
     const a = document.createElement("a");
     a.href = url;
     a.download = `${analysis.symbol}-indicators.csv`;
     a.click();
     URL.revokeObjectURL(url);
   }
   ```
2. Add a CSV download button to each stock panel header.

**Files to modify**: `client/src/pages/Terminal.tsx`.

---

### Project 5: Dark/Light Theme Toggle

**Difficulty**: Medium | **Skills**: CSS custom properties, React state, theming

Add a theme toggle button that switches between the Bloomberg dark theme and a light terminal theme.

**What to build**: A toggle button in the header that switches all colors. The selected theme should persist in `localStorage`.

**Key steps**:
1. Define light theme CSS variables in `index.css`:
   ```css
   [data-theme="light"] {
     --bb-bg: #f0f4f8;
     --bb-surface: #ffffff;
     --bb-surface-2: #e8edf2;
     --bb-border: #c8d0d8;
     --bb-text: #1a2332;
     --bb-text-muted: #5a6a7a;
     --bb-amber: #e65100;  /* darker amber for light mode contrast */
     /* ... etc */
   }
   ```
2. Add a theme state to `Terminal.tsx`: `const [theme, setTheme] = useState("dark")`.
3. Apply the theme to the root div: `data-theme={theme}`.
4. Store theme preference in `localStorage`.
5. Add a toggle button (sun/moon icon) to the header.

**Files to modify**: `client/src/pages/Terminal.tsx`, `client/src/index.css`.

---

### Project 6: Test Suite with Vitest

**Difficulty**: Medium | **Skills**: Testing, Vitest, test-driven development

Write a test suite for the indicators engine.

**What to build**: Unit tests for `computeAllIndicators`, `synthesizeSignal`, and the helper functions (`sma`, `ema`, `rsi`).

**Key steps**:
1. Install Vitest: `npm install -D vitest @vitest/ui`.
2. Add test script to `package.json`: `"test": "vitest run"`.
3. Create `client/src/lib/indicators.test.ts`.
4. Write tests:
   ```typescript
   import { describe, it, expect } from "vitest";

   // You need to export the helper functions from indicators.ts to test them.
   // Either export them directly, or test via computeAllIndicators.

   describe("sma", () => {
     it("returns NaN for insufficient data", () => {
       // ...
     });
     it("computes correct average for known values", () => {
       // manually: sma([1,2,3,4,5], 3) = [NaN, NaN, 2, 3, 4]
       // ...
     });
   });

   describe("synthesizeSignal", () => {
     it("returns STRONG BUY when all signals are BUY", () => {
       const allBuy = Array(10).fill({ signal: "BUY" });
       expect(synthesizeSignal(allBuy).signal).toBe("STRONG BUY");
     });
   });
   ```
5. Add tests for edge cases: empty data, all-zero prices, single data point.

**Files to create**: `client/src/lib/indicators.test.ts`.
**Files to modify**: `client/src/lib/indicators.ts` (export helper functions), `package.json`.

---

### Project 7: Multi-Timeframe Analysis

**Difficulty**: Hard | **Skills**: Full-stack, new API parameters, React state

Add the ability to compare indicators across multiple timeframes (1-month, 3-month, 1-year, 2-year).

**What to build**: A timeframe selector that re-analyzes the same symbols using different amounts of historical data. Compare how RSI at 1-month timeframe differs from RSI at 2-year timeframe.

**Key steps**:
1. Add a `range` parameter to the server API: `GET /api/ohlcv?symbols=AAPL&range=1y`.
2. Update `fetchOHLCVForSymbol` to accept a `range` parameter and pass it to Yahoo Finance.
3. Add a timeframe selector UI (buttons: 1M, 3M, 6M, 1Y, 2Y) to `Terminal.tsx`.
4. Add `timeframe` state and pass it to `doAnalysis`.
5. Show timeframe-specific results and allow comparison.

**Files to modify**: `server/routes.ts`, `client/src/pages/Terminal.tsx`.

---

### Finishing the Capstone

After completing your capstone project:

1. **Test it thoroughly**: Try edge cases, unexpected inputs, network failures.
2. **Review the code**: Does it follow the patterns in the rest of the codebase?
3. **Run the build**: `npm run build` — ensure no TypeScript errors.
4. **Run type checking**: `npm run check` — ensure all types are satisfied.

---

## Appendix A: Quick Reference — Key Files

| File | Purpose | Key Contents |
|------|---------|--------------|
| `client/src/main.tsx` | Client entry point | Mount React app, hash setup |
| `client/src/App.tsx` | Router | Route definitions |
| `client/src/pages/Terminal.tsx` | Main UI | All state, all handlers, all rendering |
| `client/src/lib/indicators.ts` | Math engine | 50 indicators, synthesizeSignal |
| `client/src/lib/queryClient.ts` | HTTP client | apiRequest, React Query config |
| `client/src/index.css` | Global styles | Bloomberg theme variables, animations |
| `server/index.ts` | Server entry point | Express setup, middleware, startup |
| `server/routes.ts` | API routes | GET /api/ohlcv, Yahoo Finance, mock data |
| `server/static.ts` | Production serving | Static file serving, catch-all route |
| `shared/schema.ts` | Data contracts | OHLCVData, IndicatorResult, Zod validators |
| `vite.config.ts` | Build config | Path aliases, output directory |
| `tsconfig.json` | TypeScript config | Strict mode, path aliases |
| `package.json` | Project config | Scripts, dependencies |

---

## Appendix B: Debugging Cheat Sheet

**Problem: App won't start**
1. Run `npm install` — ensures dependencies are installed.
2. Check if port 5000 is in use: `netstat -an | grep 5000`.
3. Look at the terminal output for error messages.

**Problem: Changes not reflected in browser**
1. Check if HMR is connected (blue circle in bottom-left of Vite dev server output).
2. Hard-refresh: Ctrl+Shift+R (clears cache).
3. Check the terminal for TypeScript compilation errors.

**Problem: API returns no data**
1. Open DevTools Network tab, check the `/api/ohlcv` request.
2. Check response status code and body.
3. Try the URL directly in a new browser tab.
4. Check server terminal output for error messages.

**Problem: TypeScript errors**
1. Run `npm run check` to see all type errors.
2. Hover over the red underlined code in your editor.
3. Read the error message — TypeScript errors are usually specific and helpful.

**Problem: React component not updating**
1. Add `console.log` inside the component to verify it is re-rendering.
2. Check that you are using the state setter (`setX`), not mutating the state directly.
3. Check that the state value actually changed (React skips re-renders if values are identical).

---

## Appendix C: Glossary

| Term | Definition |
|------|-----------|
| **API** | Application Programming Interface — a defined way for programs to communicate |
| **Async/Await** | JavaScript syntax for writing asynchronous code that looks synchronous |
| **Bundler** | Tool that combines many source files into fewer output files (Vite, esbuild) |
| **Component** | A reusable piece of UI defined as a function in React |
| **CSS Custom Property** | A CSS variable defined with `--name: value` and used with `var(--name)` |
| **EMA** | Exponential Moving Average — a moving average that weights recent prices more heavily |
| **Event Loop** | Node.js's mechanism for handling async I/O without threads |
| **Express** | A minimal web framework for Node.js |
| **Flexbox** | A CSS layout system for arranging items in rows or columns |
| **HMR** | Hot Module Replacement — updating modules in a running app without full reload |
| **HTTP** | HyperText Transfer Protocol — the request/response protocol of the web |
| **JSX** | JavaScript XML — HTML-like syntax used in React components |
| **JSON** | JavaScript Object Notation — a text format for structured data |
| **Middleware** | A function in the Express pipeline that processes requests before they reach route handlers |
| **OHLCV** | Open, High, Low, Close, Volume — the standard fields in stock price data |
| **Props** | Properties passed from parent to child components in React |
| **Query Parameter** | Key-value pairs in a URL after the `?` character |
| **React** | A JavaScript library for building user interfaces |
| **REST** | Representational State Transfer — a style for designing HTTP APIs |
| **RSI** | Relative Strength Index — a momentum indicator ranging 0-100 |
| **SMA** | Simple Moving Average — the arithmetic mean of the last N values |
| **SPA** | Single-Page Application — a web app that loads once and updates via JavaScript |
| **State** | Data in a React component that can change over time, triggering re-renders |
| **TypeScript** | A superset of JavaScript that adds static type checking |
| **Vite** | A fast development server and build tool for modern web apps |

---

*Study plan complete. The next step is to open `http://localhost:5000`, run `npm install && npm run dev`, and start with Module 0.*
