import { useMemo, useState } from 'react'

interface PaginationOptions {
  totalItems: number
  initialPageSize?: number
}

/** Client-side pagination with clamped page index. */
export function usePagination({ totalItems, initialPageSize = 8 }: PaginationOptions) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(page, pageCount)

  const range = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return { start, end: start + pageSize }
  }, [safePage, pageSize])

  return {
    page: safePage,
    pageCount,
    pageSize,
    range,
    setPage: (next: number) => setPage(Math.min(Math.max(1, next), pageCount)),
    nextPage: () => setPage(Math.min(page + 1, pageCount)),
    previousPage: () => setPage(Math.max(1, page - 1)),
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
    resetToFirstPage: () => setPage(1),
  }
}
