import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addFeedSource,
  fetchSourceChanges,
  fetchSourceStats,
  setSourceStatus,
  suggestRadioStation
} from '../sourceAdmin'
import { rpc } from '@/lib/supabase'
import { capture } from '@/lib/posthog'

vi.mock('@/lib/supabase', () => ({ rpc: vi.fn(), default: {} }))
vi.mock('@/lib/posthog', () => ({ capture: vi.fn(), captureException: vi.fn() }))

const mockedRpc = vi.mocked(rpc)

// Builds the thenable-with-abortSignal shape that `rpc()` returns.
const rpcResult = (result: { data: unknown; error: { message: string } | null }) => {
  const thenable = Promise.resolve(result)
  return { abortSignal: () => thenable, then: thenable.then.bind(thenable) }
}

const ok = (data: unknown) => mockedRpc.mockReturnValue(rpcResult({ data, error: null }) as never)

beforeEach(() => {
  mockedRpc.mockReset()
  vi.mocked(capture).mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('fetchSourceStats', () => {
  it('calls get_source_stats and returns the rows', async () => {
    ok([{ source: { id: 's1' } }])
    await expect(fetchSourceStats()).resolves.toEqual([{ source: { id: 's1' } }])
    expect(mockedRpc).toHaveBeenCalledWith('get_source_stats', {})
  })

  it('returns an empty list for a null result', async () => {
    ok(null)
    await expect(fetchSourceStats()).resolves.toEqual([])
  })

  it('throws the Postgrest error through', async () => {
    mockedRpc.mockReturnValue(
      rpcResult({ data: null, error: { message: 'Only admin users can see source stats' } }) as never
    )
    await expect(fetchSourceStats()).rejects.toEqual({ message: 'Only admin users can see source stats' })
  })
})

describe('fetchSourceChanges', () => {
  it('passes the source id', async () => {
    ok([])
    await expect(fetchSourceChanges('s1')).resolves.toEqual([])
    expect(mockedRpc).toHaveBeenCalledWith('get_source_changes', { p_source_id: 's1' })
  })
})

describe('addFeedSource', () => {
  it('trims strings and sends null for empty optional fields', async () => {
    ok({ id: 'new' })
    await addFeedSource({
      type: 'youtube',
      platformId: ' UCabc ',
      displayName: ' Voz Media ',
      reason: '  Covers Venezuelan politics  ',
      locationState: '  ',
      languages: ['es'],
      homepageUrl: ''
    })
    expect(mockedRpc).toHaveBeenCalledWith('admin_add_feed_source', {
      p_type: 'youtube',
      p_platform_id: 'UCabc',
      p_display_name: 'Voz Media',
      p_reason: 'Covers Venezuelan politics',
      p_location_state: null,
      p_languages: ['es'],
      p_homepage_url: null
    })
  })

  it('does not send the reason to PostHog', async () => {
    ok({ id: 'new' })
    await addFeedSource({
      type: 'podcast',
      platformId: 'https://feed.example/rss',
      displayName: 'El Hilo',
      reason: 'secret reason',
      locationState: 'Florida',
      languages: [],
      homepageUrl: 'https://elhilo.example'
    })
    expect(JSON.stringify(vi.mocked(capture).mock.calls)).not.toContain('secret reason')
    expect(mockedRpc).toHaveBeenCalledWith(
      'admin_add_feed_source',
      expect.objectContaining({ p_languages: null, p_location_state: 'Florida' })
    )
  })
})

describe('suggestRadioStation', () => {
  it('maps every field to its p_* argument', async () => {
    ok({ id: 'new' })
    await suggestRadioStation({
      displayName: 'Radio Paz',
      reason: 'Local news',
      stationId: 'KABA - 90.3 FM',
      streamUrl: '',
      locationState: 'Texas',
      languages: ['es', 'en'],
      homepageUrl: null
    })
    expect(mockedRpc).toHaveBeenCalledWith('admin_suggest_radio_station', {
      p_display_name: 'Radio Paz',
      p_reason: 'Local news',
      p_stream_url: null,
      p_station_id: 'KABA - 90.3 FM',
      p_location_state: 'Texas',
      p_languages: ['es', 'en'],
      p_homepage_url: null
    })
  })
})

describe('setSourceStatus', () => {
  it('sends id, status and trimmed reason', async () => {
    ok({ id: 's1', status: 'paused' })
    await expect(setSourceStatus('s1', 'paused', ' Music only ')).resolves.toEqual({ id: 's1', status: 'paused' })
    expect(mockedRpc).toHaveBeenCalledWith('admin_set_source_status', {
      p_source_id: 's1',
      p_status: 'paused',
      p_reason: 'Music only'
    })
  })
})
