import { useEffect, useState } from 'react'
import { initDuckDB } from '../services/duckdb'

interface UseDuckDBResult {
  ready: boolean
  initError: string | null
}

export function useDuckDB(): UseDuckDBResult {
  const [ready, setReady] = useState(false)
  const [initError, setInitError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    initDuckDB()
      .then(() => {
        if (!cancelled) setReady(true)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err)
          setInitError(`Failed to initialize query engine: ${msg}`)
        }
      })
    return () => { cancelled = true }
  }, [])

  return { ready, initError }
}
