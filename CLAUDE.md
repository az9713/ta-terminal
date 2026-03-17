# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Bloomberg Terminal-style stock market technical analysis app. Full-stack React/Express application with 50 technical indicators, Yahoo Finance data fetching with mock data fallback, and a dark theme UI.

## Commands

- **Dev server**: `npm run dev` (Express + Vite HMR on port 5000)
- **Build**: `npm run build` (Vite client → `dist/public/`, esbuild server → `dist/index.cjs`)
- **Production**: `npm run start`
- **Type check**: `npm run check` (runs `tsc`)
- **DB push**: `npm run db:push` (Drizzle Kit, not actively used)

## Architecture

### Stack
- **Client**: React 18 + TypeScript, Vite, TanStack React Query, wouter (hash routing), Tailwind CSS, shadcn/ui (new-york style), Recharts
- **Server**: Express 5, tsx for dev, esbuild for production bundling
- **Shared**: Zod schemas in `shared/schema.ts`

### Path Aliases
- `@/*` → `client/src/*`
- `@shared/*` → `shared/*`

### Data Flow
1. User enters stock symbols in `Terminal.tsx`
2. Client calls `GET /api/ohlcv?symbols=AAPL,NVDA` via `apiRequest()` (in `client/src/lib/queryClient.ts`)
3. Server fetches 2 years of daily OHLCV data from Yahoo Finance v8 API (no API key needed), falls back to seeded mock data if unavailable
4. Client computes all 50 technical indicators locally in `client/src/lib/indicators.ts`
5. `synthesizeSignal()` combines indicator signals into an overall recommendation (STRONG BUY → STRONG SELL)

### Key Files
- `client/src/pages/Terminal.tsx` — Main (and only) page component, contains all UI logic
- `client/src/lib/indicators.ts` — 50 technical indicators engine (RSI, MACD, Bollinger, Ichimoku, etc.) organized by category: Momentum, Trend, Volatility, Volume, Moving Averages
- `server/routes.ts` — Single API endpoint, Yahoo Finance fetching, mock data generation
- `client/src/lib/queryClient.ts` — Centralized API request handling and React Query config

### Server Architecture
- Single Express server serves both API and client assets
- Dev: Vite dev middleware with HMR (`server/vite.ts`)
- Prod: Static file serving from `dist/public` (`server/static.ts`)
- Port 5000 (configurable via `PORT` env var)

### Styling
- Bloomberg dark theme: navy background (`#0a0e14`), amber accents (`#ff9800`)
- Signal colors: green (`#00e676` buy), red (`#ff1744` sell), yellow (`#ffd740` neutral)
- CSS custom properties defined in `client/src/index.css`, extended in `tailwind.config.ts`
- 60+ shadcn/ui components in `client/src/components/ui/`

### Windows Compatibility
- npm scripts use `cross-env` for environment variables (Windows `cmd.exe` doesn't support `VAR=value` syntax)
- `reusePort` socket option removed from server (Linux-only, causes ENOTSUP on Windows)

### Credits
- Original code by [Perplexity Computer](https://www.perplexity.ai/computer)

## Documentation

Comprehensive docs in the `docs/` directory:
- `docs/ARCHITECTURE.md` — System architecture with ASCII diagrams, data flows, component hierarchy
- `docs/API.md` — API reference for the `/api/ohlcv` endpoint
- `docs/DEVELOPER_GUIDE.md` — Step-by-step guide for developers new to full-stack web dev
- `docs/STUDY_PLAN.md` — Zero-to-hero learning plan (16 modules) using this repo as a lab
