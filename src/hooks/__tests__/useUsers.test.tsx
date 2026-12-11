import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useUserName, useUsers } from '../useUsers'
import { timedRpc } from '@/lib/timedRpc'

vi.mock('@/lib/timedRpc', () => ({ timedRpc: vi.fn() }))

const withClient =
  (queryClient: QueryClient) =>
  ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>

const labels = { pdwLabel: 'PDW team', unknownLabel: 'Someone' }

beforeEach(() => {
  vi.mocked(timedRpc).mockReset()
  vi.mocked(timedRpc).mockResolvedValue({
    data: [
      { id: 'u1', email: 'martina@example.org', raw_user_meta_data: { name: 'Martina' } },
      { id: 'u2', email: 'noname@example.org' }
    ],
    durationMs: 1
  })
})

describe('useUsers', () => {
  it('falls back to the email as the name', async () => {
    const { result } = renderHook(() => useUsers(), { wrapper: withClient(new QueryClient()) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map(user => user.raw_user_meta_data.name)).toEqual(['Martina', 'noname@example.org'])
    expect(timedRpc).toHaveBeenCalledWith('get_users')
  })
})

describe('useUserName', () => {
  it('resolves a uuid to a name', async () => {
    const { result } = renderHook(() => useUserName('u1', labels), { wrapper: withClient(new QueryClient()) })
    await waitFor(() => expect(result.current).toBe('Martina'))
  })

  it('names a null uuid as PDW without waiting for the list', () => {
    const { result } = renderHook(() => useUserName(null, labels), { wrapper: withClient(new QueryClient()) })
    expect(result.current).toBe('PDW team')
  })

  it('uses the unknown label for an id not in the list', async () => {
    const { result } = renderHook(() => useUserName('u9', labels), { wrapper: withClient(new QueryClient()) })
    await waitFor(() => expect(result.current).toBe('Someone'))
  })
})
