import * as duckdb from '@duckdb/duckdb-wasm'
import type { ColumnSchema, QueryResult } from '../types'

const ROW_LIMIT = 1000
const REGISTERED_FILE = 'data.parquet'

let db: duckdb.AsyncDuckDB | null = null
let conn: duckdb.AsyncDuckDBConnection | null = null

export async function initDuckDB(): Promise<void> {
  if (db) return
  const bundles = duckdb.getJsDelivrBundles()
  const bundle = await duckdb.selectBundle(bundles)
  const workerUrl = bundle.mainWorker!
  // Fetch the worker script and create a same-origin blob URL to satisfy
  // the browser's cross-origin Worker restriction when loading from a CDN.
  const workerScript = await fetch(workerUrl).then((r) => r.text())
  const workerBlob = new Blob([workerScript], { type: 'text/javascript' })
  const blobUrl = URL.createObjectURL(workerBlob)
  const worker = new Worker(blobUrl)
  const logger = new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING)
  db = new duckdb.AsyncDuckDB(logger, worker)
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
  conn = await db.connect()
}

export interface LoadTimings {
  downloadMs: number
  parseMs: number
}

export async function loadParquet(url: string): Promise<LoadTimings> {
  assertConnected()

  // 1. Fetch the whole file in one request — avoids DuckDB making many
  //    HTTP range requests which is the main source of slowness.
  const t0 = performance.now()
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  const buffer = new Uint8Array(await response.arrayBuffer())
  const downloadMs = performance.now() - t0

  // 2. Register buffer in DuckDB's virtual filesystem and create a view.
  const t1 = performance.now()
  await db!.registerFileBuffer(REGISTERED_FILE, buffer)
  await conn!.query(
    `CREATE OR REPLACE VIEW data AS SELECT * FROM read_parquet('${REGISTERED_FILE}')`
  )
  const parseMs = performance.now() - t1

  return { downloadMs, parseMs }
}

export async function selectAll(): Promise<QueryResult> {
  assertConnected()
  return runSql(`SELECT * FROM data`)
}

export async function runQuery(_url: string, sql: string): Promise<QueryResult> {
  assertConnected()
  return runSql(sql)
}

export async function getSchema(): Promise<ColumnSchema[]> {
  assertConnected()
  const result = await conn!.query(`DESCRIBE SELECT * FROM data`)
  return result.toArray().map((row) => {
    const r = row.toJSON() as { column_name: string; column_type: string }
    return { name: r.column_name, type: r.column_type }
  })
}

async function runSql(sql: string): Promise<QueryResult> {
  const result = await conn!.query(sql)
  const fields = result.schema.fields
  const columns = fields.map((f) => f.name)
  const numRows = result.numRows

  // Materialise rows column-by-column — faster than row.toJSON() per row.
  const colVectors = fields.map((f) => result.getChild(f.name))
  const limit = Math.min(numRows, ROW_LIMIT + 1)
  const rows: Record<string, unknown>[] = []
  for (let i = 0; i < limit; i++) {
    const row: Record<string, unknown> = {}
    for (let j = 0; j < fields.length; j++) {
      row[columns[j]!] = colVectors[j]?.get(i) ?? null
    }
    rows.push(row)
  }

  const truncated = rows.length > ROW_LIMIT
  return { columns, rows: rows.slice(0, ROW_LIMIT), truncated, rowCount: Math.min(numRows, ROW_LIMIT) }
}

function assertConnected(): void {
  if (!conn) throw new Error('DuckDB is not initialized. Call initDuckDB() first.')
}

export function isDuckDBReady(): boolean {
  return db !== null && conn !== null
}
