# Tasks: DuckDB Parquet Viewer

**Input**: Design documents from `/specs/001-duckdb-parquet-viewer/`  
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffold project, install dependencies, configure tooling

- [x] T001 Scaffold Vite + React + TypeScript project at repo root (`npm create vite@latest . -- --template react-ts`)
- [x] T002 Install runtime dependencies: `@duckdb/duckdb-wasm @tanstack/react-table @tanstack/react-virtual`
- [x] T003 Install dev dependencies: `vitest @vitest/ui @testing-library/react @testing-library/jest-dom jsdom`
- [x] T004 Configure `vite.config.ts` — add `optimizeDeps: { exclude: ['@duckdb/duckdb-wasm'] }` and Vitest config with jsdom environment
- [x] T005 Create project directory structure: `src/services/`, `src/hooks/`, `src/components/`, `tests/unit/services/`, `tests/unit/components/`
- [x] T006 [P] Delete Vite boilerplate (`src/App.css`, `src/assets/`, placeholder content in `index.css`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, DuckDB service, and React hook that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Define shared TypeScript types in `src/types.ts`: `ColumnSchema`, `QueryResult`, `ParquetSession`, `ConsoleState`, `AppState`
- [x] T008 Implement DuckDB WASM singleton and service in `src/services/duckdb.ts`: `initDuckDB()` using jsDelivr CDN bundles (`getJsDelivrBundles` + `selectBundle`), `selectAll(url)` with `LIMIT 1001` + truncation detection, `runQuery(url, sql)` with result slice to 1,000 rows, `getSchema(url)` via `DESCRIBE`
- [x] T009 Implement `useDuckDB` hook in `src/hooks/useDuckDB.ts`: call `initDuckDB()` on mount, expose `{ ready, initError }`
- [x] T010 Scaffold `src/App.tsx` with full `AppState` shape (urlInput, session, queryResult, console) and layout skeleton (URL bar slot, table slot, console slot)

**Checkpoint**: Foundation ready — all user story phases can now begin

---

## Phase 3: User Story 1 — Load Parquet File and View All Data (Priority: P1) 🎯 MVP

**Goal**: User enters a URL, submits, and sees all data (up to 1,000 rows) in a table with correct column headers — auto-populated via SELECT *.

**Independent Test**: Enter a valid public Parquet URL, click Load, confirm data table renders with correct columns and rows and shows "Showing first 1,000 rows" when applicable.

- [x] T011 [P] [US1] Implement `<UrlInputBar>` component in `src/components/UrlInputBar.tsx` — controlled URL input, Load button, Enter key submit, disabled state during loading (no Reset yet — that's US2)
- [x] T012 [P] [US1] Implement `<DataTable>` component in `src/components/DataTable.tsx` — render `QueryResult` as an HTML table with dynamic column headers from `result.columns`, data rows, loading spinner state, and empty placeholder state ("Load a Parquet file to get started")
- [x] T013 [US1] Wire US1 data flow in `src/App.tsx`: URL submit → validate non-empty → set `session.status = 'loading'` → call `selectAll(url)` → set `queryResult` + `session.status = 'ready'`
- [x] T014 [US1] Add URL validation in `src/App.tsx`: reject empty input with an inline validation message passed to `<UrlInputBar>`; validate URL format (must start with `http://` or `https://`)
- [x] T015 [US1] Add truncation banner to `<DataTable>` in `src/components/DataTable.tsx`: render "Showing first 1,000 rows" notice when `result.truncated === true`

**Checkpoint**: User Story 1 fully functional — load a Parquet URL and view its data

---

## Phase 4: User Story 2 — SQL Debugging Console (Priority: P2)

**Goal**: User types a SQL query in the console, executes it, and the main table is replaced with the query results. Reset restores the default SELECT * view. SQL errors shown inline without touching the table.

**Independent Test**: Load a file, type `SELECT COUNT(*) FROM read_parquet('...')` in the console, execute — confirm table updates to show the count result. Type invalid SQL — confirm error appears in console and table is unchanged. Click Reset — confirm table returns to full SELECT * data.

- [x] T016 [P] [US2] Implement `<SqlConsole>` component in `src/components/SqlConsole.tsx` — controlled textarea, Execute button, disabled state when `disabled === true` (no file loaded), `running` state disables button, inline `error` display below textarea, "Load a file first" hint when disabled
- [x] T017 [US2] Wire console execute flow in `src/App.tsx`: Execute → set `console.status = 'running'` → call `runQuery(session.url, console.query)` → on success: update `queryResult` + clear `console.error`; on failure: set `console.error`, leave `queryResult` unchanged
- [x] T018 [US2] Implement Reset button — add to `<UrlInputBar>` in `src/components/UrlInputBar.tsx` (visible only when `resetDisabled === false`); wire in `src/App.tsx`: Reset → re-run `selectAll(session.url)` → update `queryResult` + clear `console.query` and `console.error`
- [x] T019 [US2] Add zero-row empty state to `<DataTable>` in `src/components/DataTable.tsx`: when `result.rows.length === 0`, render "Query returned no rows" indicator
- [x] T020 [US2] Clear `console.error` in `src/App.tsx` when `console.onChange` fires (user starts typing a new query)

**Checkpoint**: User Stories 1 AND 2 both independently functional

---

## Phase 5: User Story 3 — Graceful Error Handling (Priority: P3)

**Goal**: All failure modes (invalid URL, unreachable host, CORS block, non-Parquet file, SQL errors) surface a visible, descriptive message. No silent failures.

**Independent Test**: Submit an invalid URL → see fetch error. Submit a URL returning HTML → see format error. Load a file then run `SELECT nonexistent FROM read_parquet(...)` → see SQL error in console. Previous table state preserved on console error.

- [x] T021 [P] [US3] Expand error mapping in `src/services/duckdb.ts`: catch and rethrow descriptive errors for — network/CORS failure, non-Parquet file format, DuckDB parse errors; map raw DuckDB error messages to user-readable strings
- [x] T022 [US3] Wire load error state in `src/App.tsx`: on `selectAll` failure → set `session.status = 'error'` + `session.error` message; pass error to `<UrlInputBar>` for display
- [x] T023 [US3] Add error display to `<UrlInputBar>` in `src/components/UrlInputBar.tsx`: render `session.error` message below the input field when present; clear on next submit
- [x] T024 [US3] Verify table preservation on console SQL error in `src/App.tsx`: confirm `queryResult` is NOT updated when `runQuery` throws; add explicit test case in `tests/unit/services/duckdb.test.ts`

**Checkpoint**: All error states produce visible messages; no silent failures remain

---

## Phase 6: User Story 4 — Large Dataset Performance (Priority: P4)

**Goal**: Tables with 500–10,000 rows remain responsive. Horizontal scroll available for wide schemas.

**Independent Test**: Load a Parquet file with 1,000+ rows — confirm page doesn't freeze, scrolling is smooth. Load a file with 20+ columns — confirm horizontal scroll is available.

- [x] T025 [US4] Add row virtualization to `<DataTable>` in `src/components/DataTable.tsx`: replace plain `<tbody>` row loop with `useVirtualizer` from `@tanstack/react-virtual`; set fixed container height, render only virtual rows + padding rows above/below
- [x] T026 [US4] Add horizontal scroll to `<DataTable>` container in `src/components/DataTable.tsx`: wrap table in a `div` with `overflow-x: auto; width: 100%`
- [x] T027 [US4] Manual performance validation: load a Parquet file with 5,000+ rows and 10+ columns; verify smooth scroll and no UI freeze

**Checkpoint**: All four user stories complete and independently functional

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: UX improvements and final validation

- [x] T028 [P] Add Ctrl+Enter (and Cmd+Enter on Mac) keyboard shortcut to `<SqlConsole>` in `src/components/SqlConsole.tsx` to trigger execute
- [x] T029 [P] Apply basic layout styles in `src/index.css` and `src/App.tsx`: full-width URL bar at top, data table in center taking remaining height, SQL console docked at bottom with fixed height; no UI library needed
- [x] T030 [P] Add DuckDB init error state to `src/App.tsx`: if `initError` is set, render a top-level error banner ("Failed to initialize query engine") and disable all inputs
- [x] T031 Run quickstart.md end-to-end validation: scaffold fresh install, load a real public Parquet URL (e.g., a sample dataset), verify all user stories work as specified

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — **blocks all user stories**
- **US1 (Phase 3)**: Depends on Phase 2 — no story dependencies
- **US2 (Phase 4)**: Depends on Phase 2 + Phase 3 complete (console builds on loaded-file state)
- **US3 (Phase 5)**: Depends on Phase 2 — can be worked alongside US1/US2 but integrates into same wiring
- **US4 (Phase 6)**: Depends on Phase 3 (DataTable must exist before virtualization is added)
- **Polish (Phase 7)**: Depends on all story phases complete

### Within Each Phase

- `[P]` tasks within a phase can run in parallel (different files)
- Non-`[P]` tasks within a phase depend on earlier tasks in that phase

### Parallel Opportunities

```bash
# Phase 1 parallel tasks (after T001–T005 scaffold):
T006  # Delete boilerplate

# Phase 3 parallel start (after Foundation):
T011  # UrlInputBar component
T012  # DataTable component
# T013 depends on T011 + T012

# Phase 4 parallel start (after Phase 3):
T016  # SqlConsole component
# T017 depends on T016

# Phase 5 parallel start:
T021  # Error mapping in service layer
# T022–T024 depend on T021

# Phase 7 all parallel:
T028, T029, T030  # independent polish tasks
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1 (T011–T015)
4. **STOP AND VALIDATE**: Load a real Parquet URL, confirm table renders with correct data
5. Ship MVP

### Incremental Delivery

1. Phase 1 + 2 → Foundation ready
2. Phase 3 → US1 complete → **MVP: load file and view data**
3. Phase 4 → US2 complete → **SQL console and Reset working**
4. Phase 5 → US3 complete → **all error states handled**
5. Phase 6 → US4 complete → **large dataset performance**
6. Phase 7 → Polish → **production-ready**

---

## Notes

- No test tasks generated (not requested in spec)
- `[P]` = different files, no intra-phase dependency
- Each story phase is independently completable and testable
- Commit after each phase checkpoint
- DuckDB WASM initializes once on app mount — do not reinitialize on each URL load
- URL is injected into SQL strings — validate format before use (T014)
