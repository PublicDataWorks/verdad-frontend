import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  sourceKeys,
  useAddFeedSource,
  useResolveFeedSource,
  useSetSourceStatus,
  useSourceChanges
} from '../useSourceAdmin'
import { addFeedSource, fetchSourceChanges, setSourceStatus } from '@/apis/sourceAdmin'
import { resolveFeedSource } from '@/apis/feedSourceResolve'

vi.mock('@/apis/sourceAdmin', () => ({
  addFeedSource: vi.fn(),
  fetchSourceChanges: vi.fn(),
  fetchSourceStats: vi.fn(),
  setSourceStatus: vi.fn(),
  suggestRadioStation: vi.fn()
}))
vi.mock('@/apis/feedSourceResolve', () => ({ resolveFeedSource: vi.fn() }))

const authState: { session: { access_token: string } | null } = { session: { access_token: 'token-1' } }
vi.mock('@/providers/auth', () => ({ useAuth: () => authState }))

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })

const withClient =
  (queryClient: QueryClient) =>
  ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>

beforeEach(() => {
  vi.clearAllMocks()
  authState.session = { access_token: 'token-1' }
})

describe('useSetSourceStatus', () => {
  it('invalidates every source query on success', async () => {
    const queryClient = makeClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    vi.mocked(setSourceStatus).mockResolvedValue({ id: 's1' } as never)

    const { result } = renderHook(() => useSetSourceStatus(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate({ sourceId: 's1', status: 'paused', reason: 'Music only' }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(setSourceStatus).toHaveBeenCalledWith('s1', 'paused', 'Music only')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: sourceKeys.all })
  })

  it('surfaces the error and does not invalidate on failure', async () => {
    const queryClient = makeClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    vi.mocked(setSourceStatus).mockRejectedValue({ message: 'No such source' })

    const { result } = renderHook(() => useSetSourceStatus(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate({ sourceId: 's1', status: 'retired', reason: 'Gone' }))
    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toEqual({ message: 'No such source' })
    expect(invalidate).not.toHaveBeenCalled()
  })
})

describe('useAddFeedSource', () => {
  it('invalidates the stats after adding', async () => {
    const queryClient = makeClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    vi.mocked(addFeedSource).mockResolvedValue({ id: 'new' } as never)

    const { result } = renderHook(() => useAddFeedSource(), { wrapper: withClient(queryClient) })
    act(() =>
      result.current.mutate({
        type: 'youtube',
        platformId: 'UC1',
        displayName: 'Voz',
        reason: 'Because',
        locationState: null,
        languages: ['es'],
        homepageUrl: null
      })
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: sourceKeys.all })
  })
})

describe('useSourceChanges', () => {
  it('does not fetch without an id', () => {
    const { result } = renderHook(() => useSourceChanges(undefined), { wrapper: withClient(makeClient()) })
    expect(result.current.fetchStatus).toBe('idle')
    expect(fetchSourceChanges).not.toHaveBeenCalled()
  })

  it('fetches the history for an id', async () => {
    vi.mocked(fetchSourceChanges).mockResolvedValue([])
    const { result } = renderHook(() => useSourceChanges('s1'), { wrapper: withClient(makeClient()) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fetchSourceChanges).toHaveBeenCalledWith('s1')
  })
})

describe('useResolveFeedSource', () => {
  it('sends the session token', async () => {
    vi.mocked(resolveFeedSource).mockResolvedValue({ platform_id: 'UC1' } as never)
    const { result } = renderHook(() => useResolveFeedSource(), { wrapper: withClient(makeClient()) })
    act(() => result.current.mutate('https://youtube.com/@x'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(resolveFeedSource).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://youtube.com/@x', accessToken: 'token-1' })
    )
  })

  it('fails without a session', async () => {
    authState.session = null
    const { result } = renderHook(() => useResolveFeedSource(), { wrapper: withClient(makeClient()) })
    act(() => result.current.mutate('https://youtube.com/@x'))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(resolveFeedSource).not.toHaveBeenCalled()
  })
})
