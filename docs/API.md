# API Documentation

## Table of Contents

- [Overview](#overview)
- [Beginner Concepts](#beginner-concepts)
- [Endpoint: GET /api/ohlcv](#endpoint-get-apiohlcv)
  - [Query Parameters](#query-parameters)
  - [Success Response](#success-response-200)
  - [Error Responses](#error-responses)
- [OHLCV Data Format](#ohlcv-data-format)
- [Data Sources](#data-sources)
  - [Yahoo Finance](#yahoo-finance)
  - [Mock Data Fallback](#mock-data-fallback)
- [Internal Data Flow](#internal-data-flow)
- [Examples](#examples)

---

## Overview

The Bloomberg Terminal app exposes a single HTTP API endpoint that returns historical stock price data in OHLCV format. The server fetches data from Yahoo Finance at no cost and with no API key required. When Yahoo Finance is unreachable (network issues, rate limiting, etc.), the server automatically falls back to deterministic mock data so the UI always has something to display.

**Base URL (development):** `http://localhost:5000`

---

## Beginner Concepts

If you are new to APIs and financial data, this section explains the terminology used throughout this document.

### What is an API endpoint?

An API endpoint is a specific URL that your application can send a request to in order to receive data. Think of it like a vending machine: you press a button (send a request to a URL) and you receive a specific product (a JSON response with data).

### What is a query parameter?

A query parameter is extra information you attach to a URL after a `?` character. For example:

```
http://localhost:5000/api/ohlcv?symbols=AAPL
                                ^^^^^^^^^^^^^^^
                                This is the query parameter
```

You can include multiple query parameters by separating them with `&`:

```
http://localhost:5000/api/ohlcv?symbols=AAPL&interval=1d
```

### What are HTTP status codes?

Every API response includes a numeric status code that tells you whether the request succeeded or failed:

| Code | Meaning |
|------|---------|
| `200` | OK — the request succeeded and data is included in the response |
| `400` | Bad Request — you sent invalid input (e.g., no symbols provided) |
| `404` | Not Found — the server could not find data for what you requested |
| `500` | Internal Server Error — something unexpected went wrong on the server |

### What is JSON?

JSON (JavaScript Object Notation) is a text format used to transmit structured data. It looks like this:

```json
{
  "name": "Apple Inc.",
  "symbol": "AAPL",
  "price": 172.34
}
```

All responses from this API are JSON.

---

## Endpoint: GET /api/ohlcv

Returns historical OHLCV (Open, High, Low, Close, Volume) price data for one or more stock ticker symbols covering approximately 2 years of daily trading data.

```
GET /api/ohlcv?symbols=AAPL,NVDA
```

---

### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `symbols` | string | Yes | Comma-separated list of stock ticker symbols |

#### `symbols` Validation Rules

- Each symbol must match the pattern `/^[A-Z.\-]{1,10}$/` — only uppercase letters, dots, and hyphens are allowed, with a minimum length of 1 character and a maximum of 10 characters.
- The input is automatically converted to uppercase before validation, so `aapl` is treated as `AAPL`.
- A maximum of 5 symbols are processed per request. Any symbols beyond the fifth are silently dropped.
- Symbols that fail the format validation are silently ignored. If all symbols fail validation, a 400 error is returned.

#### Valid symbol examples

```
AAPL         Standard US equity ticker
NVDA         Standard US equity ticker
BRK.B        Berkshire Hathaway Class B (contains a dot)
BF-B         Brown-Forman Class B (contains a hyphen)
```

#### Invalid symbol examples

```
aapl123      Contains digits
TOO-LONG-SYM Exceeds 10 characters
$SPX         Contains a special character ($)
             Empty string
```

---

### Success Response (200)

When at least one symbol returns data, the server responds with HTTP 200 and the following JSON structure:

```json
{
  "data": {
    "AAPL": [
      {
        "date": "2024-03-15",
        "open": 171.25,
        "high": 172.50,
        "low": 170.80,
        "close": 172.34,
        "volume": 45000000
      },
      {
        "date": "2024-03-18",
        "open": 173.00,
        "high": 174.10,
        "low": 172.45,
        "close": 173.72,
        "volume": 51230000
      }
    ],
    "NVDA": [
      {
        "date": "2024-03-15",
        "open": 87.60,
        "high": 89.20,
        "low": 86.95,
        "close": 88.74,
        "volume": 210000000
      }
    ]
  },
  "source": "yahoo",
  "fetchedAt": "2024-03-15T14:32:05.123Z"
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `data` | object | A map of symbol strings to arrays of OHLCV rows. Each key is an uppercase ticker symbol. |
| `source` | string | Indicates where the data came from. See values below. |
| `fetchedAt` | string | ISO 8601 timestamp of when the server completed the fetch. |
| `errors` | string[] | Optional. Present only when one or more symbols fell back to mock data. Each entry describes which symbol failed and why. |

#### `source` Field Values

| Value | Meaning |
|-------|---------|
| `"yahoo"` | All requested symbols were successfully fetched from Yahoo Finance. |
| `"mock"` | All symbols failed to fetch from Yahoo Finance and used generated mock data instead. |
| `"mixed"` | Some symbols came from Yahoo Finance and some fell back to mock data. |

#### Response with partial failures (mixed source)

When some symbols succeed and some fall back to mock data, an `errors` array is included alongside the `data`:

```json
{
  "data": {
    "AAPL": [...],
    "TSLA": [...]
  },
  "source": "mixed",
  "errors": [
    "TSLA: Yahoo Finance unavailable, using simulated data"
  ],
  "fetchedAt": "2024-03-15T14:32:05.123Z"
}
```

Note that a `mixed` source response still returns HTTP 200. The `errors` array is informational — data is present for every symbol in `data`, regardless of its origin.

---

### Error Responses

#### 400 — No valid symbols provided

Returned when the `symbols` parameter is missing, empty, or all provided symbols fail format validation.

```json
{
  "error": "No valid symbols provided"
}
```

Example triggers:
- `GET /api/ohlcv` (no `symbols` parameter at all)
- `GET /api/ohlcv?symbols=` (empty string)
- `GET /api/ohlcv?symbols=123,!!!` (all symbols contain invalid characters)

#### 404 — No data returned for any symbol

Returned when all symbols passed validation but the server could not retrieve or generate any data for them. This is an uncommon edge case; mock data generation is expected to always succeed.

```json
{
  "error": "Could not fetch data for any symbol",
  "details": [
    "AAPL: Yahoo Finance unavailable, using simulated data"
  ]
}
```

#### 500 — Internal server error

Returned when an unexpected exception occurs inside the route handler that was not caught by the per-symbol error handling. The message will reflect the underlying error when possible.

```json
{
  "error": "Internal server error"
}
```

---

## OHLCV Data Format

OHLCV stands for **Open, High, Low, Close, Volume**. These are the five standard data points recorded for every trading day in financial markets. Each object in a symbol's data array represents one trading day.

```json
{
  "date": "2024-03-15",
  "open": 171.25,
  "high": 172.50,
  "low": 170.80,
  "close": 172.34,
  "volume": 45000000
}
```

| Field | Type | Description |
|-------|------|-------------|
| `date` | string | The trading date in `YYYY-MM-DD` format (ISO 8601). Weekends and market holidays are excluded. |
| `open` | number | The price of the stock at market open (9:30 AM ET for US markets). Rounded to 2 decimal places. |
| `high` | number | The highest price the stock reached during the trading day. Rounded to 2 decimal places. |
| `low` | number | The lowest price the stock reached during the trading day. Rounded to 2 decimal places. |
| `close` | number | The price of the stock at market close (4:00 PM ET for US markets). Rounded to 2 decimal places. This is the most commonly referenced price. |
| `volume` | integer | The total number of shares traded during the day. A higher volume means more buying and selling activity. |

### Why these five fields?

- **Open and Close** show the net direction of the day — if `close > open`, it was a positive day ("green candle"); if `close < open`, it was a negative day ("red candle").
- **High and Low** show the full range of price movement, capturing intraday volatility.
- **Volume** provides context. A big price move on low volume is less significant than the same move on high volume.

Together, these five values are the building blocks for virtually every technical indicator in financial analysis (RSI, MACD, Bollinger Bands, etc.).

---

## Data Sources

### Yahoo Finance

The primary data source is the Yahoo Finance v8 chart API. It is publicly accessible with no API key or registration required.

**Request URL pattern:**
```
https://query1.finance.yahoo.com/v8/finance/chart/{SYMBOL}?range=2y&interval=1d
```

| Detail | Value |
|--------|-------|
| Range | 2 years |
| Interval | Daily (`1d`) |
| Approximate rows returned | ~500 trading days |
| Request timeout | 15 seconds |
| Authentication | None required |
| Rate limiting | Not officially documented; a `User-Agent` header is sent to reduce the chance of bot-detection blocks |

**Data cleaning:** Yahoo Finance occasionally returns `null` values for specific days (market holidays, data gaps). Any row where any of the five OHLCV values is `null` is skipped entirely, so the returned arrays contain only complete rows.

### Mock Data Fallback

When a Yahoo Finance request fails for any reason (timeout, network error, unknown symbol, rate limiting), the server automatically generates deterministic mock data for that symbol instead of returning an error.

**Key properties of mock data:**

- **Deterministic:** The same symbol always generates the exact same sequence of prices. This means refreshing the page will not cause the charts to jump around when Yahoo Finance is down.
- **Seeded from the symbol name:** The seed is derived by summing `charCode * position` for each character in the symbol string, then fed into a Linear Congruential Generator (LCG). Different symbols produce different price histories.
- **Realistic structure:** Prices follow a random walk with configurable volatility (1.5–2.5% daily), realistic volume ranges (5M–55M shares), and proper high/low relationships around each day's open/close.
- **Weekends excluded:** The generator increments calendar days but skips Saturday (day 6) and Sunday (day 0), matching real market behavior.
- **Approximately 400 trading days** are generated per symbol.

**Base prices used for well-known symbols:**

| Symbol | Base Price |
|--------|-----------|
| AAPL | $232 |
| MSFT | $415 |
| NVDA | $135 |
| GOOGL | $172 |
| AMZN | $206 |
| META | $605 |
| TSLA | $275 |
| AMD | $112 |
| NFLX | $1,020 |
| AVGO | $205 |
| JPM | $265 |
| V | $340 |
| TSM | $195 |
| WMT | $92 |

For any symbol not in the above list, the base price is randomly generated in the range $100–$300 (using the same seeded RNG, so it stays consistent).

---

## Internal Data Flow

This section describes what happens inside the server from the moment a request arrives to the moment a response is sent.

```
Client                          Server
  |                               |
  |  GET /api/ohlcv?symbols=...   |
  |-----------------------------> |
  |                               |
  |                   1. Extract and validate symbols
  |                      - Split on comma
  |                      - Uppercase each symbol
  |                      - Filter by regex /^[A-Z.\-]{1,10}$/
  |                      - Truncate to max 5 symbols
  |                      - If empty -> 400 response
  |                               |
  |                   2. For each valid symbol (sequential):
  |                      a. Attempt Yahoo Finance fetch
  |                         GET https://query1.finance.yahoo.com/v8/finance/chart/{SYMBOL}
  |                         (15 second timeout)
  |                               |
  |                      b. On success:
  |                         - Parse JSON response
  |                         - Extract timestamps and OHLCV arrays
  |                         - Skip any rows with null values
  |                         - Round prices to 2 decimal places
  |                         - Store result[symbol] = rows
  |                               |
  |                      c. On failure (any error):
  |                         - Log error to console
  |                         - Generate mock data for this symbol
  |                         - Store result[symbol] = mockRows
  |                         - Append to errors array
  |                         - Set source = "mixed"
  |                               |
  |                   3. Determine final source value:
  |                      - errors.length === 0            -> "yahoo"
  |                      - errors.length === symbols.length -> "mock"
  |                      - otherwise                      -> "mixed"
  |                               |
  |                   4. If result is empty -> 404 response
  |                               |
  |                   5. Send 200 JSON response:
  |                      { data, source, errors?, fetchedAt }
  |                               |
  |  200 OK + JSON body           |
  | <-----------------------------|
  |                               |
```

**Note on sequencing:** The server fetches symbols one at a time in sequence, not in parallel. This avoids hammering the Yahoo Finance API with simultaneous requests, which could increase the likelihood of rate-limiting.

---

## Examples

### Single symbol

Fetch 2 years of daily data for Apple:

```bash
curl "http://localhost:5000/api/ohlcv?symbols=AAPL"
```

### Multiple symbols

Fetch data for three symbols in one request:

```bash
curl "http://localhost:5000/api/ohlcv?symbols=AAPL,NVDA,MSFT"
```

### Maximum symbols (5)

The server accepts up to 5 symbols. The 6th and beyond are silently dropped:

```bash
curl "http://localhost:5000/api/ohlcv?symbols=AAPL,NVDA,MSFT,GOOGL,AMZN,TSLA"
# TSLA is dropped; only AAPL, NVDA, MSFT, GOOGL, AMZN are fetched
```

### Symbol with special characters (dot, hyphen)

```bash
curl "http://localhost:5000/api/ohlcv?symbols=BRK.B,BF-B"
```

### Empty symbols parameter — triggers 400

```bash
curl "http://localhost:5000/api/ohlcv?symbols="
```

Expected response:

```json
{
  "error": "No valid symbols provided"
}
```

### All-lowercase input — automatically uppercased

```bash
curl "http://localhost:5000/api/ohlcv?symbols=aapl,nvda"
# Treated as AAPL,NVDA
```

### In-browser URL

Paste this directly into your browser's address bar:

```
http://localhost:5000/api/ohlcv?symbols=GOOGL
```

Most browsers will display the JSON response directly. For a more readable view, install a browser extension like "JSON Formatter" or "JSONView".

### Piping the response through `jq` for readability

```bash
curl -s "http://localhost:5000/api/ohlcv?symbols=AAPL" | jq '.source'
# "yahoo"

curl -s "http://localhost:5000/api/ohlcv?symbols=AAPL" | jq '.data.AAPL | length'
# 502  (number of trading days returned)

curl -s "http://localhost:5000/api/ohlcv?symbols=AAPL" | jq '.data.AAPL[-1]'
# The most recent day's OHLCV row
```
