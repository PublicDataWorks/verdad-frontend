import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addChannelMember,
  createChannel,
  deleteChannel,
  fetchChannel,
  fetchChannelNewCount,
  fetchChannels,
  fetchChannelStarred,
  markChannelSeen,
  removeChannelMember,
  setChannelDigest,
  setChannelPublished,
  updateChannel
} from '../channel'
import { rpc } from '@/lib/supabase'
import { capture } from '@/lib/posthog'
import { TELEMETRY_ARGS_ALLOWLIST } from '@/lib/timedRpc'

vi.mock('@/lib/supabase', () => ({ rpc: vi.fn(), default: {} }))
vi.mock('@/lib/posthog', () => ({ capture: vi.fn(), captureException: vi.fn() }))

const mockedRpc = vi.mocked(rpc)

const rpcResult = (result: { data: unknown; error: { message: string } | null }) => {
  const thenable = Promise.resolve(result)
  return { abortSignal: () => thenable, then: thenable.then.bind(thenable) }
}

const ok = (data: unknown) => mockedRpc.mockReturnValue(rpcResult({ data, error: null }) as never)

const input = {
  name: '  Miami immigration ',
  description: ' Radio in South Florida. ',
  filters: { states: ['Florida'], sourceTypes: ['youtube' as const] },
  searchTerm: ' asilo ',
  orderBy: 'latest' as const
}

beforeEach(() => {
  mockedRpc.mockReset()
  vi.mocked(capture).mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('channel RPCs', () => {
  it('lists channels and reads a null list as empty', async () => {
    ok(null)
    await expect(fetchChannels()).resolves.toEqual([])
    expect(mockedRpc).toHaveBeenCalledWith('list_channels', {})
  })

  it('gets one channel', async () => {
    ok({ id: 'c1' })
    await expect(fetchChannel('c1')).resolves.toEqual({ id: 'c1' })
    expect(mockedRpc).toHaveBeenCalledWith('get_channel', { p_channel_id: 'c1' })
  })

  it('creates with trimmed strings and the saved filters', async () => {
    ok({ id: 'c1' })
    await createChannel(input)
    expect(mockedRpc).toHaveBeenCalledWith('create_channel', {
      p_name: 'Miami immigration',
      p_description: 'Radio in South Florida.',
      p_filters: { states: ['Florida'], sourceTypes: ['youtube'] },
      p_search_term: 'asilo',
      p_order_by: 'latest'
    })
  })

  it('updates every field', async () => {
    ok({ id: 'c1' })
    await updateChannel('c1', input)
    expect(mockedRpc).toHaveBeenCalledWith(
      'update_channel',
      expect.objectContaining({ p_channel_id: 'c1', p_name: 'Miami immigration' })
    )
  })

  it('deletes, shares, removes, publishes, marks seen and saves the digest', async () => {
    ok({ id: 'c1' })
    await deleteChannel('c1')
    expect(mockedRpc).toHaveBeenLastCalledWith('delete_channel', { p_channel_id: 'c1' })
    await addChannelMember('c1', '  ana@newsroom.org ')
    expect(mockedRpc).toHaveBeenLastCalledWith('add_channel_member', {
      p_channel_id: 'c1',
      p_email: 'ana@newsroom.org'
    })
    await removeChannelMember('c1', 'u2')
    expect(mockedRpc).toHaveBeenLastCalledWith('remove_channel_member', { p_channel_id: 'c1', p_user_id: 'u2' })
    await setChannelPublished('c1', true)
    expect(mockedRpc).toHaveBeenLastCalledWith('set_channel_published', { p_channel_id: 'c1', p_published: true })
    await markChannelSeen('c1')
    expect(mockedRpc).toHaveBeenLastCalledWith('mark_channel_seen', { p_channel_id: 'c1' })
    await setChannelDigest('c1', { frequency: 'weekly', weekday: 3, content: 'starred' })
    expect(mockedRpc).toHaveBeenLastCalledWith('set_channel_digest', {
      p_channel_id: 'c1',
      p_frequency: 'weekly',
      p_weekday: 3,
      p_content: 'starred'
    })
  })

  it('passes the resolved filter to get_channel_starred and fills a null result', async () => {
    ok(null)
    await expect(
      fetchChannelStarred({ channelId: 'c1', filter: { sources: ['VOZ'] }, language: 'spanish', searchTerm: 'asilo' })
    ).resolves.toEqual({ snippets: [], total: 0 })
    expect(mockedRpc).toHaveBeenCalledWith('get_channel_starred', {
      p_channel_id: 'c1',
      p_filter: { sources: ['VOZ'] },
      p_language: 'spanish',
      p_search_term: 'asilo',
      p_limit: 12
    })
  })

  it('reads one cheap latest page for the new count', async () => {
    ok({ snippets: [{ id: 's1', recorded_at: 'x' }], total_pages: null, num_of_snippets: null })
    await expect(fetchChannelNewCount({ filter: { states: ['Texas'] }, language: 'english' })).resolves.toEqual([
      { id: 's1', recorded_at: 'x' }
    ])
    expect(mockedRpc).toHaveBeenCalledWith('get_snippets', {
      p_language: 'english',
      p_filter: { states: ['Texas'] },
      page: 0,
      page_size: 20,
      p_order_by: 'latest',
      p_search_term: '',
      p_include_count: false
    })
  })

  it('throws the Postgrest error through', async () => {
    mockedRpc.mockReturnValue(rpcResult({ data: null, error: { message: 'Channel not found' } }) as never)
    await expect(fetchChannel('c9')).rejects.toEqual({ message: 'Channel not found' })
  })

  it('keeps every channel RPC out of the telemetry args allowlist', () => {
    ;[
      'list_channels',
      'get_channel',
      'create_channel',
      'update_channel',
      'delete_channel',
      'add_channel_member',
      'remove_channel_member',
      'set_channel_published',
      'get_channel_starred',
      'mark_channel_seen',
      'set_channel_digest'
    ].forEach(name => expect(TELEMETRY_ARGS_ALLOWLIST.has(name)).toBe(false))
  })
})
