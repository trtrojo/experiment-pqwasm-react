import { useRef, useMemo, useEffect } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { QueryResult } from '../types'

interface Props {
  result: QueryResult | null
  loading: boolean
  loadStartedAt: number | null
}

const columnHelper = createColumnHelper<Record<string, unknown>>()

export function DataTable({ result, loading, loadStartedAt }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!result || !loadStartedAt) return
    const start = loadStartedAt
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        console.log(`[parquet] table painted: ${(performance.now() - start).toFixed(0)}ms after state update`)
      })
    })
    return () => cancelAnimationFrame(raf1)
  }, [result, loadStartedAt])

  const columns = useMemo(
    () =>
      result
        ? result.columns.map((col) =>
            columnHelper.accessor((row) => row[col], {
              id: col,
              header: col,
              cell: (info) => {
                const val = info.getValue()
                return val === null || val === undefined ? '' : String(val)
              },
            })
          )
        : [],
    [result?.columns.join(',')]  // re-derive only when column names change
  )

  const data = useMemo(() => result?.rows ?? [], [result])

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  const { rows } = table.getRowModel()

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 36,
    overscan: 10,
  })

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()
  const paddingTop = virtualItems.length > 0 ? virtualItems[0]!.start : 0
  const paddingBottom =
    virtualItems.length > 0
      ? totalSize - virtualItems[virtualItems.length - 1]!.end
      : 0

  if (loading) {
    return (
      <div className="table-state">
        <div className="spinner" aria-label="Loading" />
        <span>Loading Parquet file…</span>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="table-state table-placeholder">
        Load a Parquet file to get started
      </div>
    )
  }

  if (result.rows.length === 0) {
    return (
      <div className="table-state">Query returned no rows</div>
    )
  }

  return (
    <div className="table-wrapper">
      {result.truncated && (
        <div className="truncation-banner">
          Showing first {result.rowCount.toLocaleString()} rows
        </div>
      )}
      <div className="table-scroll-container" ref={containerRef}>
        <div style={{ overflowX: 'auto', width: '100%' }}>
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {paddingTop > 0 && (
                <tr><td style={{ height: `${paddingTop}px` }} colSpan={columns.length} /></tr>
              )}
              {virtualItems.map((virtualRow) => {
                const row = rows[virtualRow.index]!
                return (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                )
              })}
              {paddingBottom > 0 && (
                <tr><td style={{ height: `${paddingBottom}px` }} colSpan={columns.length} /></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
