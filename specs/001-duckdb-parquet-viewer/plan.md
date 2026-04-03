# Implementation Plan: DuckDB Parquet Viewer

**Branch**: `001-duckdb-parquet-viewer` | **Date**: 2026-04-02 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/001-duckdb-parquet-viewer/spec.md`

## Summary

Build a single-page React application that lets users load a remote Parquet file via URL and explore its data using DuckDB WASM. On load, a `SELECT * LIMIT 1000` runs automatically and populates a virtualized data table. A SQL debugging console lets users run arbitrary queries against the loaded file, with results replacing the main table. A Reset button restores the default view.

**Tech stack**: Vite + React 18 + TypeScript, `@duckdb/duckdb-wasm` (jsDelivr CDN bundles), TanStack Table v8, `@tanstack/react-virtual`.

## Technical Context

**Language/Version**: TypeScript 5 / React 18  
**Primary Dependencies**: `@duckdb/duckdb-wasm`, `@tanstack/react-table` v8, `@tanstack/react-virtual`  
**Storage**: N/A — client-side only, no persistence  
**Testing**: Vitest + React Testing Library  
**Target Platform**: Web browser (desktop viewport, modern browsers with WASM + Worker support)  
**Project Type**: Single-page web application  
**Performance Goals**: <5s to first table render for 10 MB files; UI responsive at 10,000 rows  
**Constraints**: Client-side only; Parquet URLs must be CORS-permissive  
**Scale/Scope**: Single user, single page, single loaded file at a time

## Constitution Check

The project constitution is a blank template — no active architectural gates apply. Standard best practices apply:

- Keep all logic client-side (per spec assumption)
- No unnecessary dependencies
- Validate user-supplied URL before injecting into SQL strings

## Project Structure

### Documentation (this feature)

```text
specs/001-duckdb-parquet-viewer/
├── plan.md              ✅ This file
├── research.md          ✅ Phase 0 output
├── data-model.md        ✅ Phase 1 output
├── quickstart.md        ✅ Phase 1 output
├── contracts/
│   └── ui-contracts.md  ✅ Phase 1 output
└── tasks.md             # Phase 2 output (/speckit.tasks — not yet created)
```

### Source Code (repository root)

```text
src/
├── types.ts               # ColumnSchema, QueryResult, ParquetSession, ConsoleState
├── services/
│   └── duckdb.ts          # DuckDB WASM singleton: init, loadParquet, query, selectAll
├── hooks/
│   └── useDuckDB.ts       # React hook wrapping DuckDBService; exposes ready/error state
├── components/
│   ├── UrlInputBar.tsx    # URL input + Load button + Reset button
│   ├── DataTable.tsx      # TanStack Table v8 + virtual rows + truncation banner
│   └── SqlConsole.tsx     # SQL textarea + Execute button + inline error
└── App.tsx                # Root component; owns all state, orchestrates interactions

index.html
vite.config.ts
tsconfig.json

tests/
├── unit/
│   ├── services/duckdb.test.ts      # Mock DuckDB; test selectAll row cap, error mapping
│   ├── components/DataTable.test.tsx
│   ├── components/UrlInputBar.test.tsx
│   └── components/SqlConsole.test.tsx
└── integration/                     # Optional: Playwright E2E against real Parquet URLs
```

**Structure Decision**: Frontend-only SPA (no backend). All source under `src/`, tests alongside in `tests/`. No monorepo needed.

## Implementation Phases

### Phase A — Project Bootstrap

1. Scaffold Vite + React + TypeScript project at repo root
2. Install dependencies: `@duckdb/duckdb-wasm`, `@tanstack/react-table`, `@tanstack/react-virtual`
3. Install dev dependencies: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`
4. Configure `vite.config.ts` (exclude DuckDB WASM from pre-bundling)
5. Configure `vitest` in `vite.config.ts` with jsdom environment
6. Create `src/types.ts` with all shared types

### Phase B — DuckDB Service Layer

1. Implement `src/services/duckdb.ts`:
   - `initDuckDB()` — jsDelivr bundle selection, worker creation, `AsyncDuckDB` instantiation
   - `selectAll(url)` — `SELECT * FROM read_parquet('${url}') LIMIT 1001`, detect truncation
   - `runQuery(url, sql)` — execute user SQL, slice result to 1,000 rows, detect truncation
   - `getSchema(url)` — `DESCRIBE SELECT * FROM read_parquet('${url}')` → `ColumnSchema[]`
   - Error mapping: catch DuckDB errors → descriptive string messages
2. Implement `src/hooks/useDuckDB.ts` — module-level singleton init on mount, expose `{ ready, initError }`
3. Unit tests for service layer (mock `AsyncDuckDB`)

### Phase C — Components

1. `UrlInputBar.tsx` — controlled input, Load/Reset buttons, Enter key submit, disabled state during load
2. `DataTable.tsx` — TanStack Table v8 with dynamic columns from `result.columns`, virtual rows via `useVirtualizer`, truncation banner, empty/loading states
3. `SqlConsole.tsx` — controlled textarea, Execute button, Ctrl+Enter shortcut, inline SQL error display, disabled state when no file loaded

### Phase D — App Integration

1. `App.tsx` — wire all state (`urlInput`, `session`, `queryResult`, `console`), orchestrate:
   - URL submit → `loadParquet` → `selectAll` → set `queryResult`
   - Console execute → `runQuery` → update `queryResult` or set `console.error`
   - Reset → `selectAll(session.url)` → set `queryResult`
   - Loading/error state propagation to all child components
2. Basic layout/styling (CSS Modules or inline — no UI library needed)

### Phase E — Testing & Validation

1. Component unit tests (React Testing Library): render states, user interactions
2. Service unit tests (Vitest + mocks): row cap, truncation detection, error mapping
3. Manual validation against a real public Parquet file (e.g., NYC taxi dataset on S3)

## Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| DuckDB bundle strategy | jsDelivr CDN | Avoids Vite dev-server worker issues |
| Parquet loading | `read_parquet('url')` inline SQL | No file lifecycle to manage |
| Row cap mechanism | LIMIT 1001 in query, slice to 1000 at display | Detects truncation; avoids modifying user SQL |
| Console results | Replace main table | Consistent single table view; user-confirmed |
| Query history | None | User-confirmed; keep it simple |
| Reset | Re-runs SELECT * | User-confirmed; one-click restore |
| Virtualization | `@tanstack/react-virtual` | Required for 10k row performance target |

## Complexity Tracking

No constitution violations. No unusual complexity introduced.
