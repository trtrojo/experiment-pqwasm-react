import React from 'react'

interface Props {
  value: string
  onChange: (url: string) => void
  onSubmit: () => void
  onReset: () => void
  loading: boolean
  resetDisabled: boolean
  error: string | null
}

export function UrlInputBar({ value, onChange, onSubmit, onReset, loading, resetDisabled, error }: Props) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') onSubmit()
  }

  return (
    <div className="url-input-bar">
      <div className="url-input-row">
        <input
          type="url"
          className="url-input"
          placeholder="https://example.com/data.parquet"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
          aria-label="Parquet file URL"
        />
        <button
          className="btn btn-primary"
          onClick={onSubmit}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Load'}
        </button>
        {!resetDisabled && (
          <button
            className="btn btn-secondary"
            onClick={onReset}
            disabled={loading}
          >
            Reset
          </button>
        )}
      </div>
      {error && <div className="input-error">{error}</div>}
    </div>
  )
}
