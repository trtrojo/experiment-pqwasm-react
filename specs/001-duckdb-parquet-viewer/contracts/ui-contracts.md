# UI Component Contracts: DuckDB Parquet Viewer

**Phase**: 1 | **Date**: 2026-04-02 | **Branch**: `001-duckdb-parquet-viewer`

## Component Contracts

### `<UrlInputBar>`

The top-level file loader. Contains the URL input field, Load button, and Reset button.

**Props**:

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `value` | `string` | yes | Current URL input value (controlled) |
| `onChange` | `(url: string) => void` | yes | Called on every keystroke |
| `onSubmit` | `() => void` | yes | Called when Load is triggered (button click or Enter key) |
| `onReset` | `() => void` | yes | Called when Reset button is clicked |
| `loading` | `boolean` | yes | Disables input and buttons while file is loading |
| `resetDisabled` | `boolean` | yes | `true` when no file is loaded (hides/disables Reset) |

**Behaviour**:
- Submitting an empty `value` fires `onSubmit`; parent is responsible for showing the validation error
- Reset button only visible when `resetDisabled === false`
- Enter key in the input field triggers `onSubmit`

---

### `<DataTable>`

Renders query results using TanStack Table v8 + virtual rows.

**Props**:

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `result` | `QueryResult \| null` | yes | The current query result to display |
| `loading` | `boolean` | yes | Shows a loading skeleton/spinner when `true` |

**Behaviour**:
- When `result === null` and `loading === false`: renders an empty/placeholder state ("Load a Parquet file to get started")
- When `result.rows.length === 0`: renders an empty-results state ("Query returned no rows")
- When `result.truncated === true`: renders a banner "Showing first 1,000 rows"
- Supports horizontal scroll (`overflow-x: auto` on container)
- Row virtualization via `@tanstack/react-virtual` (renders only visible rows)
- Column headers are derived from `result.columns`

---

### `<SqlConsole>`

The SQL debugging console. A textarea for input and an Execute button.

**Props**:

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `query` | `string` | yes | Current SQL text (controlled) |
| `onChange` | `(sql: string) => void` | yes | Called on every keystroke |
| `onExecute` | `() => void` | yes | Called when Execute is triggered |
| `disabled` | `boolean` | yes | `true` when no file is loaded; disables input and button |
| `running` | `boolean` | yes | `true` while query is executing; disables button |
| `error` | `string \| null` | yes | SQL error message to display; `null` when no error |

**Behaviour**:
- When `disabled === true`: renders with a visual disabled state and a hint ("Load a file first")
- `error` is displayed inline below the input
- Ctrl+Enter (or Cmd+Enter) triggers `onExecute`
- `error` cleared visually when user starts typing a new query (parent clears on `onChange`)

---

## DuckDB Service Interface

The core async service that wraps DuckDB WASM. Not a React component — a module-level singleton exposed via a `useDuckDB` hook.

### `DuckDBService`

```
interface DuckDBService {
  ready: boolean

  // Initialize DuckDB WASM (called once on app mount)
  init(): Promise<void>

  // Load a Parquet file from URL and return its column schema
  loadParquet(url: string): Promise<ColumnSchema[]>

  // Execute an arbitrary SQL query against the loaded file
  // Returns capped QueryResult (≤1000 rows)
  query(sql: string): Promise<QueryResult>

  // Convenience: run SELECT * FROM read_parquet(url) LIMIT 1000
  selectAll(url: string): Promise<QueryResult>
}
```

**Error handling**:
- `loadParquet` throws a descriptive `Error` if: URL is unreachable, CORS blocked, file is not valid Parquet
- `query` throws a descriptive `Error` if: SQL is invalid, column doesn't exist, or DuckDB internal error
- Callers are responsible for catching errors and mapping them to UI state
