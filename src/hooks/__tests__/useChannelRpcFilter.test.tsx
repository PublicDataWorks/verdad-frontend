import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useChannelRpcFilter } from '../useChannelRpcFilter'
import type { FilteringOptions } from '../useFilterOptions'
import { timedRpc } from '@/lib/timedRpc'

vi.mock('@/lib/timedRpc', () => ({ timedRpc: vi.fn() }))

const mockedRpc = vi.mocked(timedRpc)

const options = {
  labels: { items: [], page_size: 0, total_pages: 0, current_page: 0 },
  states: [],
  languages: [],
  labeledBy: [],
  starredBy: [],
  sources: [
    { label: 'WAQI', value: 'WAQI' },
    { label: 'Voz', value: 'VOZ', type: 'youtube' }
  ]
} satisfies FilteringOptions

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
)

beforeEach(() => {
  mockedRpc.mockReset()
})

describe('useChannelRpcFilter', () => {
  it('is not ready without a channel', () => {
    mockedRpc.mockReturnValue(new Promise(() => {}) as never)
    const { result } = renderHook(() => useChannelRpcFilter(undefined, 'english'), { wrapper })
    expect(result.current.isReady).toBe(false)
  })

  it('is ready at once without source types', () => {
    mockedRpc.mockReturnValue(new Promise(() => {}) as never)
    const { result } = renderHook(() => useChannelRpcFilter({ states: ['Texas'] }, 'english'), { wrapper })
    expect(result.current).toEqual({ filter: { states: ['Texas'] }, isReady: true })
  })

  it('waits for the options, then resolves the types', async () => {
    mockedRpc.mockResolvedValue({ data: options, durationMs: 1 } as never)
    const { result } = renderHook(() => useChannelRpcFilter({ sourceTypes: ['youtube'] }, 'english'), { wrapper })
    expect(result.current.isReady).toBe(false)
    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.filter).toEqual({ sources: ['VOZ'] })
  })

  it('ignores the types when the options fail', async () => {
    mockedRpc.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(
      () => useChannelRpcFilter({ sourceTypes: ['youtube'], sources: ['WAQI'] }, 'english'),
      { wrapper }
    )
    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.filter).toEqual({ sources: ['WAQI'] })
  })
})
