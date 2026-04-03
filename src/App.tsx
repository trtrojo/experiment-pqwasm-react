import { useState, useCallback } from 'react'
import { useDuckDB } from './hooks/useDuckDB'
import { loadParquet, selectAll, runQuery } from './services/duckdb'
import { UrlInputBar } from './components/UrlInputBar'
import { DataTable } from './components/DataTable'
import { SqlConsole } from './components/SqlConsole'
import type { ParquetSession, QueryResult, ConsoleState } from './types'

const initialSession: ParquetSession = {
  url: '',
  status: 'idle',
  error: null,
  schema: [],
}

const initialConsole: ConsoleState = {
  query: '',
  status: 'idle',
  error: null,
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export default function App() {
  const { ready, initError } = useDuckDB()

  const [urlInput, setUrlInput] = useState('')
  const [urlError, setUrlError] = useState<string | null>(null)
  const [session, setSession] = useState<ParquetSession>(initialSession)
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null)
  const [consoleState, setConsoleState] = useState<ConsoleState>(initialConsole)
  const [loadStartedAt, setLoadStartedAt] = useState<number | null>(null)

  const handleLoad = useCallback(async () => {
    if (!urlInput.trim()) {
      setUrlError('Please enter a URL')
      return
    }
    if (!isValidUrl(urlInput.trim())) {
      setUrlError('URL must start with http:// or https://')
      return
    }
    setUrlError(null)
    const url = urlInput.trim()
    setSession({ url, status: 'loading', error: null, schema: [] })
    setQueryResult(null)
    setConsoleState(initialConsole)
    try {
      const { downloadMs, parseMs } = await loadParquet(url)
      const result = await selectAll()
      console.log(`[parquet] download: ${downloadMs.toFixed(0)}ms | parse + register: ${parseMs.toFixed(0)}ms | ${result.rowCount} rows, ${result.columns.length} cols`)
      setLoadStartedAt(performance.now())
      setSession({ url, status: 'ready', error: null, schema: [] })
      setQueryResult(result)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSession({ url, status: 'error', error: mapLoadError(msg), schema: [] })
    }
  }, [urlInput])

  const handleReset = useCallback(async () => {
    if (session.status !== 'ready' || !session.url) return
    setConsoleState(initialConsole)
    setSession((s) => ({ ...s, status: 'loading' }))
    try {
      const result = await selectAll()
      setSession((s) => ({ ...s, status: 'ready' }))
      setQueryResult(result)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSession((s) => ({ ...s, status: 'error', error: mapLoadError(msg) }))
    }
  }, [session])

  const handleExecute = useCallback(async () => {
    if (session.status !== 'ready' || !consoleState.query.trim()) return
    setConsoleState((s) => ({ ...s, status: 'running', error: null }))
    try {
      const result = await runQuery(session.url, consoleState.query)
      setQueryResult(result)
      setConsoleState((s) => ({ ...s, status: 'idle', error: null }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setConsoleState((s) => ({ ...s, status: 'error', error: mapQueryError(msg) }))
      // queryResult intentionally NOT updated on error
    }
  }, [session, consoleState.query])

  const isLoading = session.status === 'loading'
  const fileLoaded = session.status === 'ready'

  const loadError = urlError ?? (session.status === 'error' ? session.error : null)

  return (
    <div className="app">
      {initError && (
        <div className="init-error-banner">{initError}</div>
      )}
      {!ready && !initError && (
        <div className="init-banner">Initializing query engine…</div>
      )}

      <header className="app-header">
        <h1 className="app-title">Parquet Viewer</h1>
      </header>

      <main className="app-main">
        <UrlInputBar
          value={urlInput}
          onChange={(url) => {
            setUrlInput(url)
            setUrlError(null)
          }}
          onSubmit={handleLoad}
          onReset={handleReset}
          loading={isLoading || !ready}
          resetDisabled={!fileLoaded}
          error={loadError}
        />

        <div className="table-section">
          <DataTable
            result={queryResult}
            loading={isLoading}
            loadStartedAt={loadStartedAt}
          />
        </div>

        <div className="console-section">
          <SqlConsole
            query={consoleState.query}
            onChange={(sql) => setConsoleState((s) => ({ ...s, query: sql, error: null }))}
            onExecute={handleExecute}
            disabled={!fileLoaded}
            running={consoleState.status === 'running'}
            error={consoleState.error}
          />
        </div>
      </main>
    </div>
  )
}

function mapLoadError(msg: string): string {
  if (msg.includes('CORS') || msg.includes('NetworkError') || msg.includes('Failed to fetch')) {
    return 'Could not fetch the file. The URL may be unreachable or blocked by CORS. Check that the file is publicly accessible.'
  }
  if (msg.includes('Invalid parquet file') || msg.includes('not a parquet') || msg.includes('magic bytes')) {
    return 'The file at this URL does not appear to be a valid Parquet file.'
  }
  return `Failed to load file: ${msg}`
}

function mapQueryError(msg: string): string {
  if (msg.includes('Parser Error') || msg.includes('syntax error')) {
    return `SQL syntax error: ${msg}`
  }
  if (msg.includes('Binder Error') || msg.includes('column') || msg.includes('does not exist')) {
    return `Query error: ${msg}`
  }
  return `Query failed: ${msg}`
}
