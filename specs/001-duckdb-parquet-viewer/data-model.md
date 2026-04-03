# Data Model: DuckDB Parquet Viewer

**Phase**: 1 | **Date**: 2026-04-02 | **Branch**: `001-duckdb-parquet-viewer`

## Entities

### ParquetSession

Represents the currently loaded Parquet file and its connection state.

| Field | Type | Description |
|-------|------|-------------|
| `url` | `string` | The remote URL of the loaded Parquet file |
| `status` | `'idle' \| 'loading' \| 'ready' \| 'error'` | Lifecycle state of the session |
| `error` | `string \| null` | Error message if status is `'error'`, otherwise null |
| `schema` | `ColumnSchema[]` | Column definitions derived from the Parquet file metadata |

**Validation rules**:
- `url` must be non-empty and a valid HTTP/HTTPS URL before a load is attempted
- `schema` is populated only when `status === 'ready'`
- `error` is populated only when `status === 'error'`

**State transitions**:
```
idle → loading   (user submits a URL)
loading → ready  (file parsed successfully, SELECT * returned results)
loading → error  (fetch failed, CORS error, or non-Parquet file)
ready → loading  (user submits a new URL)
error → loading  (user retries with same or new URL)
ready → ready    (user runs Reset — re-runs SELECT *)
```

---

### ColumnSchema

Describes a single column from the Parquet file's schema.

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Column name as returned by DuckDB |
| `type` | `string` | DuckDB type string (e.g., `'VARCHAR'`, `'INTEGER'`, `'DOUBLE'`, `'TIMESTAMP'`) |

---

### QueryResult

Represents the output of any executed query (auto SELECT * or console query).

| Field | Type | Description |
|-------|------|-------------|
| `columns` | `string[]` | Ordered list of column names in the result |
| `rows` | `Record<string, unknown>[]` | Array of row objects keyed by column name |
| `truncated` | `boolean` | `true` if the result was capped at the row limit |
| `rowCount` | `number` | Number of rows in `rows` (after cap, ≤ 1,000) |

**Constraints**:
- `rowCount` ≤ 1,000 (display cap)
- `truncated` is set to `true` when the raw result contained ≥ 1,000 rows (heuristic)
- `columns` order matches the column order in the Parquet schema for SELECT * queries

---

### ConsoleState

Represents the state of the SQL debugging console.

| Field | Type | Description |
|-------|------|-------------|
| `query` | `string` | Current text in the SQL input field |
| `status` | `'idle' \| 'running' \| 'error'` | Execution state |
| `error` | `string \| null` | SQL error message if `status === 'error'` |

**Constraints**:
- Console is only active (enabled) when `ParquetSession.status === 'ready'`
- `query` is not persisted between sessions; cleared on page reload
- `error` is cleared when a new query is submitted

---

## Application State Shape

```
AppState
├── duckdb: { ready: boolean, initError: string | null }
├── session: ParquetSession
├── urlInput: string
├── queryResult: QueryResult | null
└── console: ConsoleState
```

## Key Relationships

- One `ParquetSession` is active at a time; loading a new URL replaces it entirely
- `QueryResult` is always derived from the current `ParquetSession` (either the auto SELECT * or a console query)
- `ConsoleState.error` and `QueryResult` are mutually exclusive outputs of a console query execution: on success, `QueryResult` is updated; on failure, `ConsoleState.error` is set and `QueryResult` is unchanged
- `ColumnSchema[]` from `ParquetSession` is used to build TanStack Table column definitions dynamically
