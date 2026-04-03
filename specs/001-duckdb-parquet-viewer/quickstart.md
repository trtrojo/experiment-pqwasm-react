# Quickstart: DuckDB Parquet Viewer

**Phase**: 1 | **Date**: 2026-04-02 | **Branch**: `001-duckdb-parquet-viewer`

## Prerequisites

- Node.js 18+
- npm or pnpm

## Setup

```bash
# Scaffold the project
npm create vite@latest . -- --template react-ts
npm install

# Install core dependencies
npm install @duckdb/duckdb-wasm @tanstack/react-table @tanstack/react-virtual

# Install dev dependencies
npm install -D vitest @vitest/ui @testing-library/react @testing-library/jest-dom jsdom
```

## Key Configuration

### `vite.config.ts`

DuckDB WASM loads workers and `.wasm` files — Vite needs to allow these to pass through without transformation:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@duckdb/duckdb-wasm'],
  },
})
```

> **Note**: Using jsDelivr CDN bundles (recommended) avoids most Vite/worker issues. The `exclude` above prevents Vite from pre-bundling DuckDB WASM, letting it load its own workers at runtime.

## Project Structure

```
src/
├── services/
│   └── duckdb.ts          # DuckDB WASM singleton + service methods
├── hooks/
│   └── useDuckDB.ts       # React hook exposing DuckDBService
├── components/
│   ├── UrlInputBar.tsx    # URL input + Load/Reset buttons
│   ├── DataTable.tsx      # TanStack Table v8 + virtual rows
│   └── SqlConsole.tsx     # SQL textarea + Execute button
├── types.ts               # Shared types: ColumnSchema, QueryResult, etc.
└── App.tsx                # Root: composes all components, owns AppState
```

## DuckDB Initialization Pattern

```ts
// src/services/duckdb.ts
import * as duckdb from '@duckdb/duckdb-wasm'

let db: duckdb.AsyncDuckDB | null = null
let conn: duckdb.AsyncDuckDBConnection | null = null

export async function initDuckDB() {
  const bundles = duckdb.getJsDelivrBundles()
  const bundle = await duckdb.selectBundle(bundles)
  const worker = new Worker(bundle.mainWorker!)
  const logger = new duckdb.ConsoleLogger()
  db = new duckdb.AsyncDuckDB(logger, worker)
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
  conn = await db.connect()
}
```

## Running Queries

```ts
// SELECT * with row cap
export async function selectAll(url: string): Promise<QueryResult> {
  const result = await conn!.query(
    `SELECT * FROM read_parquet('${url}') LIMIT 1001`
  )
  // Fetch 1001 to detect truncation, display only 1000
  const rows = result.toArray().map(r => r.toJSON())
  const truncated = rows.length > 1000
  return {
    columns: result.schema.fields.map(f => f.name),
    rows: rows.slice(0, 1000),
    truncated,
    rowCount: Math.min(rows.length, 1000),
  }
}
```

## Running Tests

```bash
npm run test       # run all tests
npm run test:ui    # open Vitest UI
```

## Development Server

```bash
npm run dev        # http://localhost:5173
```
