import { describe, expect, it, vi } from 'vitest'
import { RESOLVE_FALLBACK_ERROR, ResolveFeedSourceError, resolveFeedSource } from '../feedSourceResolve'

const BASE_URL = 'https://api.example.test'
const ACCESS_TOKEN = 'supabase-access-token'

const mockFetch = (status: number, body: string) =>
  vi.fn().mockResolvedValue(new Response(body, { status, headers: { 'Content-Type': 'application/json' } }))

const resolved = {
  type: 'youtube',
  platform_id: 'UCabcdefghijklmnopqrstuv',
  display_name: 'Voz Media',
  homepage_url: null,
  language: 'es',
  expected_hours_per_day: 2.5,
  items_per_day: 1.5,
  recent_items: [{ title: 'Entrevista', published_at: '2026-12-10T10:00:00Z', duration_seconds: 4360 }]
}

describe('resolveFeedSource', () => {
  it('posts the trimmed url with the bearer token', async () => {
    const fetchFn = mockFetch(200, JSON.stringify(resolved))
    await resolveFeedSource({
      url: ' https://youtube.com/@vozmedia ',
      accessToken: ACCESS_TOKEN,
      baseUrl: BASE_URL,
      fetchFn
    })
    expect(fetchFn).toHaveBeenCalledWith(`${BASE_URL}/api/feed-sources/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ACCESS_TOKEN}` },
      body: JSON.stringify({ url: 'https://youtube.com/@vozmedia' })
    })
  })

  it('returns the body on 200', async () => {
    const fetchFn = mockFetch(200, JSON.stringify(resolved))
    await expect(
      resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    ).resolves.toEqual(resolved)
  })

  it('fills in a missing recent_items list', async () => {
    const fetchFn = mockFetch(200, JSON.stringify({ ...resolved, recent_items: undefined }))
    const result = await resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    expect(result.recent_items).toEqual([])
  })

  it.each([
    [400, 'invalid_url'],
    [400, 'blocked_url'],
    [422, 'not_found'],
    [502, 'upstream_error']
  ] as const)('throws the code and message on %i %s', async (status, code) => {
    const fetchFn = mockFetch(status, JSON.stringify({ error: code, message: 'English text' }))
    const error: unknown = await resolveFeedSource({
      url: 'x',
      accessToken: ACCESS_TOKEN,
      baseUrl: BASE_URL,
      fetchFn
    }).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ResolveFeedSourceError)
    expect(error).toMatchObject({ code, status, message: 'English text' })
  })

  it.each([401, 403])('throws the plain error text with no code on %i', async status => {
    const fetchFn = mockFetch(status, JSON.stringify({ error: 'Invalid token' }))
    const error: unknown = await resolveFeedSource({
      url: 'x',
      accessToken: ACCESS_TOKEN,
      baseUrl: BASE_URL,
      fetchFn
    }).catch((err: unknown) => err)
    expect(error).toMatchObject({ code: null, status, message: 'Invalid token' })
  })

  it('accepts a source without a name', async () => {
    const fetchFn = mockFetch(200, JSON.stringify({ ...resolved, display_name: null }))
    const result = await resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    expect(result.display_name).toBeNull()
  })

  it('throws a generic error on a non-JSON error body', async () => {
    const fetchFn = mockFetch(500, '<html>oops</html>')
    await expect(
      resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    ).rejects.toThrow(RESOLVE_FALLBACK_ERROR)
  })

  it('throws a generic error on a 200 without the expected fields', async () => {
    const fetchFn = mockFetch(200, JSON.stringify({ ok: true }))
    await expect(
      resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    ).rejects.toThrow(RESOLVE_FALLBACK_ERROR)
  })

  it('throws a generic error on a network failure', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(
      resolveFeedSource({ url: 'x', accessToken: ACCESS_TOKEN, baseUrl: BASE_URL, fetchFn })
    ).rejects.toThrow(RESOLVE_FALLBACK_ERROR)
  })
})
