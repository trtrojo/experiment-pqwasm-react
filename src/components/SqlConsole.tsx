import React from 'react'

interface Props {
  query: string
  onChange: (sql: string) => void
  onExecute: () => void
  disabled: boolean
  running: boolean
  error: string | null
}

export function SqlConsole({ query, onChange, onExecute, disabled, running, error }: Props) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      onExecute()
    }
  }

  return (
    <div className="sql-console">
      <div className="sql-console-header">
        <span className="sql-console-title">SQL Console</span>
        <button
          className="btn btn-primary btn-sm"
          onClick={onExecute}
          disabled={disabled || running}
        >
          {running ? 'Running…' : 'Execute'}
        </button>
      </div>
      <textarea
        className="sql-textarea"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={disabled ? 'Load a file first' : 'SELECT * FROM data LIMIT 100'}
        rows={4}
        spellCheck={false}
        aria-label="SQL query input"
      />
      {error && <div className="sql-error">{error}</div>}
    </div>
  )
}
