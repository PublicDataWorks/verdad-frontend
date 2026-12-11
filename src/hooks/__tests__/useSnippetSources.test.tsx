import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePagedSnippetSources, useSnippetSource, useSnippetSources } from '../useSnippetSources'
import { fetchSnippetSources } from '@/apis/source'
import type { SnippetSource } from '@/types/source'
import type { PaginatedResponse, Snippet } from '@/types/snippet'

vi.mock('@/apis/source', () => ({ fetchSnippetSources: vi.fn() }))
vi.mock('@/apis/snippet', () => ({}))

const mockedFetch = vi.mocked(fetchSnippetSources)

const source = (id: string): SnippetSource => ({
  snippet_id: id,
  source_type: 'youtube',
  source_name: 'Voz Media',
  source_code: 'VOZMEDIA',
  original_url: null,
  original_offset_seconds: null,
  item_title: null,
  published_at: null
})

const page = (ids: string[], currentPage = 0): PaginatedResponse => ({
  snippets: ids.map(id => ({ id }) as Snippet),
  currentPage,
  total_pages: null,
  total_snippets: null
})

const withClient = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

beforeEach(() => {
  mockedFetch.mockReset()
  mockedFetch.mockImplementation(async ids => ids.filter(id => id !== 'unknown').map(source))
})

describe('useSnippetSources', () => {
  it('does not fetch for an empty list', () => {
    const { result } = renderHook(() => useSnippetSources([]), { wrapper: withClient() })

    expect(mockedFetch).not.toHaveBeenCalled()
    expect(result.current.byId.size).toBe(0)
  })

  it('returns a map keyed by snippet id, leaving unknown ids out', async () => {
    const { result } = renderHook(() => useSnippetSources(['a', 'unknown']), { wrapper: withClient() })

    await waitFor(() => expect(result.current.byId.size).toBe(1))
    expect(result.current.byId.get('a')).toEqual(source('a'))
    expect(result.current.byId.has('unknown')).toBe(false)
  })

  it('shares the cache between the same ids in another order', async () => {
    const wrapper = withClient()
    const { result: firstResult } = renderHook(() => useSnippetSources(['a', 'b']), { wrapper })
    await waitFor(() => expect(firstResult.current.byId.size).toBe(2))

    const { result: secondResult } = renderHook(() => useSnippetSources(['b', 'a']), { wrapper })

    expect(secondResult.current.byId.size).toBe(2)
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  // The hook retries once (about a second), so allow for that.
  it('reports an error and returns an empty map', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mockedFetch.mockRejectedValue(new Error('boom'))

    const { result } = renderHook(() => useSnippetSources(['a']), { wrapper: withClient() })

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 4000 })
    expect(result.current.byId.size).toBe(0)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})

describe('useSnippetSource', () => {
  it('returns the source of one snippet', async () => {
    const { result } = renderHook(() => useSnippetSource('a'), { wrapper: withClient() })

    await waitFor(() => expect(result.current.source).toEqual(source('a')))
  })

  it('does not fetch without an id', () => {
    const { result } = renderHook(() => useSnippetSource(''), { wrapper: withClient() })

    expect(mockedFetch).not.toHaveBeenCalled()
    expect(result.current.source).toBeUndefined()
  })
})

describe('usePagedSnippetSources', () => {
  it('makes one call per page and does not refetch old pages when a page is added', async () => {
    const { result, rerender } = renderHook(
      ({ pages }: { pages: PaginatedResponse[] | undefined }) => usePagedSnippetSources(pages),
      { wrapper: withClient(), initialProps: { pages: [page(['a', 'b'])] } }
    )
    await waitFor(() => expect(result.current.size).toBe(2))
    expect(mockedFetch).toHaveBeenCalledTimes(1)

    rerender({ pages: [page(['a', 'b']), page(['c'], 1)] })

    await waitFor(() => expect(result.current.size).toBe(3))
    expect(mockedFetch).toHaveBeenCalledTimes(2)
    expect(mockedFetch).toHaveBeenLastCalledWith(['c'], expect.anything())
  })

  it('returns an empty map with no pages', () => {
    const { result } = renderHook(() => usePagedSnippetSources(undefined), { wrapper: withClient() })

    expect(result.current.size).toBe(0)
    expect(mockedFetch).not.toHaveBeenCalled()
  })
})
