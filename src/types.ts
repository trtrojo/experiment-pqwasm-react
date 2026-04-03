export interface ColumnSchema {
  name: string
  type: string
}

export interface QueryResult {
  columns: string[]
  rows: Record<string, unknown>[]
  truncated: boolean
  rowCount: number
}

export type SessionStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface ParquetSession {
  url: string
  status: SessionStatus
  error: string | null
  schema: ColumnSchema[]
}

export type ConsoleStatus = 'idle' | 'running' | 'error'

export interface ConsoleState {
  query: string
  status: ConsoleStatus
  error: string | null
}

export interface AppState {
  duckdb: { ready: boolean; initError: string | null }
  session: ParquetSession
  urlInput: string
  queryResult: QueryResult | null
  console: ConsoleState
}
