import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  channelKeys,
  useChannel,
  useChannelNewCount,
  useDeleteChannel,
  useMarkChannelSeen,
  useRemoveChannelMember,
  useSetChannelPublished,
  useUpdateChannel
} from '../useChannels'
import {
  deleteChannel,
  fetchChannel,
  fetchChannelNewCount,
  markChannelSeen,
  removeChannelMember,
  setChannelPublished,
  updateChannel
} from '@/apis/channel'
import type { Channel, ChannelSummary } from '@/types/channel'

vi.mock('@/apis/channel', () => ({
  addChannelMember: vi.fn(),
  createChannel: vi.fn(),
  deleteChannel: vi.fn(),
  fetchChannel: vi.fn(),
  fetchChannelNewCount: vi.fn(),
  fetchChannels: vi.fn(),
  fetchChannelStarred: vi.fn(),
  markChannelSeen: vi.fn(),
  removeChannelMember: vi.fn(),
  setChannelDigest: vi.fn(),
  setChannelPublished: vi.fn(),
  updateChannel: vi.fn()
}))

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })

const withClient =
  (queryClient: QueryClient) =>
  ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>

const summary = (overrides: Partial<ChannelSummary> = {}): ChannelSummary => ({
  id: 'c1',
  name: 'Texas',
  description: '',
  filters: { states: ['Texas'] },
  search_term: '',
  order_by: 'latest',
  owner_id: 'u1',
  my_role: 'owner',
  is_published: false,
  published_at: null,
  member_count: 0,
  last_seen_at: '2026-12-10T00:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...overrides
})

const channel = (overrides: Partial<Channel> = {}): Channel => ({
  ...summary(),
  owner: { id: 'u1', email: 'a@x.org', name: 'Ana', avatar_url: null },
  members: [],
  label_names: [],
  missing_label_count: 0,
  digest: { frequency: 'off', weekday: 1, content: 'starred_and_new', last_sent_at: null },
  ...overrides
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useChannel', () => {
  it('does not fetch without an id', () => {
    const { result } = renderHook(() => useChannel(undefined), { wrapper: withClient(makeClient()) })
    expect(result.current.fetchStatus).toBe('idle')
    expect(fetchChannel).not.toHaveBeenCalled()
  })

  it('does not retry "Channel not found"', async () => {
    // The hook's own retry rule must win over the client default here.
    const queryClient = new QueryClient()
    vi.mocked(fetchChannel).mockRejectedValue({ message: 'Channel not found' })
    const { result } = renderHook(() => useChannel('c9'), { wrapper: withClient(queryClient) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(fetchChannel).toHaveBeenCalledTimes(1)
  })
})

describe('channel mutations', () => {
  it('update writes the returned channel into the detail and invalidates the list and starred', async () => {
    const queryClient = makeClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const updated = channel({ name: 'Texas 2026' })
    vi.mocked(updateChannel).mockResolvedValue(updated)

    const { result } = renderHook(() => useUpdateChannel(), { wrapper: withClient(queryClient) })
    act(() =>
      result.current.mutate({
        id: 'c1',
        input: { name: 'Texas 2026', description: '', filters: {}, searchTerm: '', orderBy: 'latest' }
      })
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(queryClient.getQueryData(channelKeys.detail('c1'))).toEqual(updated)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: channelKeys.list() })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: channelKeys.starredAll('c1') })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: channelKeys.newCountAll('c1') })
  })

  it('delete removes the detail entry and invalidates the list', async () => {
    const queryClient = makeClient()
    queryClient.setQueryData(channelKeys.detail('c1'), channel())
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    vi.mocked(deleteChannel).mockResolvedValue({ id: 'c1' })

    const { result } = renderHook(() => useDeleteChannel(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate('c1'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(queryClient.getQueryData(channelKeys.detail('c1'))).toBeUndefined()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: channelKeys.list() })
  })

  it('leaving forgets the channel; removing someone keeps the returned channel', async () => {
    const queryClient = makeClient()
    queryClient.setQueryData(channelKeys.detail('c1'), channel())
    vi.mocked(removeChannelMember).mockResolvedValueOnce({ id: 'c1', left: true })

    const { result } = renderHook(() => useRemoveChannelMember(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate({ id: 'c1', userId: 'me' }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryData(channelKeys.detail('c1'))).toBeUndefined()

    const afterRemoval = channel({ member_count: 0 })
    vi.mocked(removeChannelMember).mockResolvedValueOnce(afterRemoval)
    act(() => result.current.mutate({ id: 'c1', userId: 'u2' }))
    await waitFor(() => expect(queryClient.getQueryData(channelKeys.detail('c1'))).toEqual(afterRemoval))
  })

  it('unpublishing a channel I lose access to forgets it', async () => {
    const queryClient = makeClient()
    queryClient.setQueryData(channelKeys.detail('c1'), channel({ my_role: 'published' }))
    vi.mocked(setChannelPublished).mockResolvedValue(channel({ my_role: null, is_published: false }))

    const { result } = renderHook(() => useSetChannelPublished(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate({ id: 'c1', published: false }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryData(channelKeys.detail('c1'))).toBeUndefined()
  })

  it('surfaces errors without touching the cache', async () => {
    const queryClient = makeClient()
    const before = channel()
    queryClient.setQueryData(channelKeys.detail('c1'), before)
    vi.mocked(setChannelPublished).mockRejectedValue({ message: 'Only the channel owner can do this' })

    const { result } = renderHook(() => useSetChannelPublished(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate({ id: 'c1', published: true }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(queryClient.getQueryData(channelKeys.detail('c1'))).toBe(before)
  })
})

describe('useMarkChannelSeen', () => {
  it('sets last_seen_at in the list cache', async () => {
    const queryClient = makeClient()
    queryClient.setQueryData(channelKeys.list(), [summary(), summary({ id: 'c2' })])
    vi.mocked(markChannelSeen).mockResolvedValue({
      previous_seen_at: '2026-12-10T00:00:00Z',
      last_seen_at: '2026-12-11T09:00:00Z'
    })

    const { result } = renderHook(() => useMarkChannelSeen(), { wrapper: withClient(queryClient) })
    act(() => result.current.mutate('c1'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const list = queryClient.getQueryData<ChannelSummary[]>(channelKeys.list())
    expect(list?.map(entry => entry.last_seen_at)).toEqual(['2026-12-11T09:00:00Z', '2026-12-10T00:00:00Z'])
    expect(result.current.data?.previous_seen_at).toBe('2026-12-10T00:00:00Z')
  })
})

describe('useChannelNewCount', () => {
  it('is disabled for a channel never opened', () => {
    const { result } = renderHook(
      () => useChannelNewCount(summary({ last_seen_at: null }), { states: ['Texas'] }, 'english', true),
      { wrapper: withClient(makeClient()) }
    )
    expect(result.current.fetchStatus).toBe('idle')
    expect(fetchChannelNewCount).not.toHaveBeenCalled()
  })

  it('counts the rows recorded since the last visit', async () => {
    vi.mocked(fetchChannelNewCount).mockResolvedValue([
      { id: 's1', recorded_at: '2026-12-11T00:00:00Z' },
      { id: 's2', recorded_at: '2026-12-09T00:00:00Z' }
    ])
    const { result } = renderHook(() => useChannelNewCount(summary(), { states: ['Texas'] }, 'english', true), {
      wrapper: withClient(makeClient())
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ count: 1, capped: false })
    expect(fetchChannelNewCount).toHaveBeenCalledWith(
      expect.objectContaining({ filter: { states: ['Texas'] }, language: 'english', searchTerm: '' })
    )
  })
})
