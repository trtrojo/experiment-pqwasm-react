# Research: DuckDB Parquet Viewer

**Phase**: 0 | **Date**: 2026-04-02 | **Branch**: `001-duckdb-parquet-viewer`

## Decision Log

### 1. Project Scaffold

- **Decision**: Vite + React 18 + TypeScript
- **Rationale**: Vite is the standard modern React scaffold; TypeScript gives type safety for dynamic Parquet schemas (column names as strings, values as unknown). Minimal config overhead.
- **Alternatives considered**: Create React App (deprecated/slow), Next.js (unnecessary server complexity for a purely client-side tool)

---

### 2. DuckDB WASM Initialization Strategy

- **Decision**: Use jsDelivr CDN bundles (`getJsDelivrBundles()` + `selectBundle()`) for initialization
- **Rationale**: Vite's dev server cannot resolve worker scripts from npm-installed packages in dev mode — using CDN bundles sidesteps this entirely and works in both dev and production without extra Vite plugin configuration. `selectBundle()` auto-detects browser capabilities (threading, WASM SIMD) and returns the optimal bundle.
- **Alternatives considered**: Manual `?url` imports of WASM/worker files — works in production builds but breaks Vite dev server; requires a custom Vite plugin to fix dev mode. Added complexity not justified for an exploratory tool.

---

### 3. Remote Parquet Loading

- **Decision**: Direct SQL via `read_parquet('https://...')` inline in queries
- **Rationale**: Simpler than `registerFileURL()` — no file lifecycle management needed, no virtual filename to track. DuckDB WASM fetches via browser `fetch()` with HTTP range request support (efficient for large files).
- **Alternatives considered**: `registerFileURL()` — useful if you need to reference the same file under multiple aliases or manage lifecycle explicitly; overkill here. `httpfs` extension — not available in DuckDB WASM.
- **CORS note**: Remote URLs must return `Access-Control-Allow-Origin` headers. This is documented as an assumption in the spec; no proxy layer is needed for in-scope use cases.

---

### 4. SQL Table Reference

- **Decision**: Store the loaded URL in state and interpolate it directly into SQL strings: `SELECT * FROM read_parquet('${url}') LIMIT 1000`
- **Rationale**: No virtual filename registration means no alias to manage. The URL is the canonical identifier of the loaded dataset.
- **Security note**: URL is user-supplied and injected into SQL. Must be validated (non-empty, valid URL format) before use to prevent malformed queries. DuckDB WASM runs client-side only — no server-side SQL injection risk, but validation keeps error messages meaningful.

---

### 5. Data Table Library

- **Decision**: TanStack Table v8 (`@tanstack/react-table`) + `@tanstack/react-virtual` for row virtualization
- **Rationale**: TanStack Table v8 is headless (no bundled CSS), handles dynamic column schemas via `createColumnHelper` with a generic `Record<string, unknown>` row type, and has first-class virtualization integration via `@tanstack/react-virtual`. Handles horizontal scroll naturally via CSS (`overflow-x: auto` on the container).
- **Alternatives considered**: AG Grid (heavy, overkill), react-data-grid (less flexible for dynamic schemas), plain HTML table (no virtualization — performance risk at 1,000+ rows)

---

### 6. Row Cap Implementation

- **Decision**: Apply `LIMIT 1000` in the auto-query (`SELECT * FROM read_parquet(...) LIMIT 1000`); for console queries, slice the returned result array to 1,000 rows at the display layer rather than modifying the user's SQL
- **Rationale**: Appending LIMIT to user SQL is fragile (user may already have LIMIT, or use CTEs/subqueries). Slicing the result array at display time is safe and transparent.
- **Display**: Show "Showing first 1,000 rows" banner when `result.rows.length === 1000` (a heuristic — sufficient for this tool).

---

### 7. DuckDB Connection Lifecycle

- **Decision**: Initialize DuckDB once on app mount (singleton), keep connection open for the session
- **Rationale**: DuckDB WASM initialization is expensive (~1–3s). Re-initializing on each URL load would be slow. A single connection reused across queries is the standard pattern.
- **Implementation**: React context or a module-level singleton with a custom `useDuckDB` hook that exposes `{ db, conn, ready }`.

---

### 8. Testing

- **Decision**: Vitest + React Testing Library
- **Rationale**: Vitest is the natural Vite companion (same config, faster than Jest for Vite projects). React Testing Library for component tests. DuckDB WASM integration tests are limited in JSDOM — unit tests will mock the DuckDB service layer; true integration testing requires a real browser (Playwright if needed later).
- **Alternatives considered**: Jest — works but requires extra Vite/Babel bridge config.
