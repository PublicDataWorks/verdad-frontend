import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useResolvedFilters } from '../useResolvedFilters'
import type { FilteringOptions } from '../useFilterOptions'
import { timedRpc } from '@/lib/timedRpc'
import { NO_SOURCE_SENTINEL } from '@/utils/sourceFilter'

// `useFilters` calls `fetchFilteringOptions` inside its own module, so mock the RPC layer under it.
vi.mock('@/lib/timedRpc', () => ({ timedRpc: vi.fn() }))

const mockedRpc = vi.mocked(timedRpc)
// Returns the filter options the way `timedRpc` wraps an RPC result.
const mockOptions = (result: Promise<FilteringOptions>) =>
  mockedRpc.mockReturnValue(result.then(data => ({ data, durationMs: 1 })) as never)

const options = {
  labels: { items: [], page_size: 0, total_pages: 0, current_page: 0 },
  states: [],
  languages: [],
  labeledBy: [],
  starredBy: [],
  sources: [
    { label: 'Radio Mambí - WAQI', value: 'WAQI' }, // Old backend: no type
    { label: 'Voz Media - VOZMEDIA', value: 'VOZMEDIA', type: 'youtube' },
    { label: 'El Hilo - ELHILO', value: 'ELHILO', type: 'podcast' }
  ]
} satisfies FilteringOptions

const wrapperFor = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  mockedRpc.mockReset()
})

describe('useResolvedFilters', () => {
  it('is ready at once and leaves the filters unchanged without types', () => {
    mockOptions(
      new Promise(() => {
        // Never settles: the options stay loading.
      })
    )
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?sources=WAQI&states=Florida')
    })

    expect(result.current.isReady).toBe(true)
    expect(result.current.filters.sources).toEqual(['WAQI'])
    expect(result.current.filters.states).toEqual(['Florida'])
    expect(result.current.filters).not.toHaveProperty('sourceTypes')
  })

  it('is not ready while options load with types set, then resolves the codes', async () => {
    let resolveOptions: (value: FilteringOptions) => void = () => undefined
    mockOptions(
      new Promise(resolve => {
        resolveOptions = resolve
      })
    )
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?sourceTypes=youtube,podcast')
    })

    expect(result.current.isReady).toBe(false)

    resolveOptions(options)

    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.filters.sources).toEqual(['VOZMEDIA', 'ELHILO'])
    expect(result.current.filters).not.toHaveProperty('sourceTypes')
  })

  it('reads an option without a type as radio', async () => {
    mockOptions(Promise.resolve(options))
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?sourceTypes=radio&sources=VOZMEDIA')
    })

    await waitFor(() => expect(result.current.filters.sources).toEqual(['WAQI']))
  })

  it('sends the sentinel when a selected type has no sources', async () => {
    mockOptions(Promise.resolve({ ...options, sources: [{ label: 'Radio Mambí - WAQI', value: 'WAQI' }] }))
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?sourceTypes=podcast')
    })

    await waitFor(() => expect(result.current.filters.sources).toEqual([NO_SOURCE_SENTINEL]))
  })

  it('ignores the types and becomes ready when the options fail to load', async () => {
    mockedRpc.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?sourceTypes=youtube&sources=WAQI')
    })

    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.filters.sources).toEqual(['WAQI'])
  })

  it('never passes the edited channel id on', () => {
    mockOptions(Promise.resolve(options))
    const { result } = renderHook(() => useResolvedFilters('english'), {
      wrapper: wrapperFor('/search?states=Texas&channel=c1')
    })

    expect(result.current.filters).not.toHaveProperty('editingChannelId')
    expect(result.current.filters.states).toEqual(['Texas'])
  })
})
