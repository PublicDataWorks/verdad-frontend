import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchSnippetSources, SNIPPET_SOURCES_MAX_IDS } from '../source'
import { rpc } from '@/lib/supabase'

vi.mock('@/lib/supabase', () => ({ rpc: vi.fn(), default: {} }))
vi.mock('@/lib/posthog', () => ({ capture: vi.fn(), captureException: vi.fn() }))

const mockedRpc = vi.mocked(rpc)

// Builds the thenable-with-abortSignal shape that `rpc()` returns.
const rpcResult = (result: { data: unknown; error: { message: string } | null }) => {
  const thenable = Promise.resolve(result)
  return { abortSignal: vi.fn(() => thenable), then: thenable.then.bind(thenable) }
}

const youtube = {
  source_type: 'youtube',
  source_name: 'Voz Media',
  source_code: 'VOZMEDIA',
  original_url: 'https://www.youtube.com/watch?v=abc&t=754',
  original_offset_seconds: 754,
  item_title: 'Entrevista',
  published_at: '2026-12-03T14:05:00Z'
}

beforeEach(() => {
  mockedRpc.mockReset()
})

describe('fetchSnippetSources', () => {
  it('makes no call for an empty list', async () => {
    await expect(fetchSnippetSources([])).resolves.toEqual([])
    expect(mockedRpc).not.toHaveBeenCalled()
  })

  it('calls get_snippet_sources and turns the keyed object into entries with snippet_id', async () => {
    mockedRpc.mockReturnValue(rpcResult({ data: { a: youtube }, error: null }) as never)

    const result = await fetchSnippetSources(['a', 'b', 'a'])

    expect(mockedRpc).toHaveBeenCalledWith('get_snippet_sources', { p_snippet_ids: ['a', 'b'] })
    // 'b' is missing from the response: unknown, so no entry.
    expect(result).toEqual([{ ...youtube, snippet_id: 'a' }])
  })

  it('treats a null response as no sources', async () => {
    mockedRpc.mockReturnValue(rpcResult({ data: null, error: null }) as never)

    await expect(fetchSnippetSources(['a'])).resolves.toEqual([])
  })

  it('passes the abort signal through', async () => {
    const result = rpcResult({ data: {}, error: null })
    mockedRpc.mockReturnValue(result as never)
    const { signal } = new AbortController()

    await fetchSnippetSources(['a'], signal)

    expect(result.abortSignal).toHaveBeenCalledWith(signal)
  })

  it('splits long lists into calls of at most the maximum number of ids', async () => {
    mockedRpc.mockImplementation(() => rpcResult({ data: {}, error: null }) as never)
    const ids = Array.from({ length: SNIPPET_SOURCES_MAX_IDS + 5 }, (_, i) => `id-${i}`)

    await fetchSnippetSources(ids)

    expect(mockedRpc).toHaveBeenCalledTimes(2)
    expect(mockedRpc.mock.calls[0][1]).toEqual({ p_snippet_ids: ids.slice(0, SNIPPET_SOURCES_MAX_IDS) })
    expect(mockedRpc.mock.calls[1][1]).toEqual({ p_snippet_ids: ids.slice(SNIPPET_SOURCES_MAX_IDS) })
  })

  it('rethrows the Supabase error', async () => {
    mockedRpc.mockReturnValue(rpcResult({ data: null, error: { message: 'boom' } }) as never)

    await expect(fetchSnippetSources(['a'])).rejects.toEqual({ message: 'boom' })
  })
})
