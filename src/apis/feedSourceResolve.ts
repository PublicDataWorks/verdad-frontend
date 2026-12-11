import type { ResolvedFeedSource } from '@/types/sourceAdmin'

type FetchLike = typeof fetch

export interface ResolveFeedSourceOptions {
  /** The link the admin pasted */
  url: string
  /** Supabase access token of the current session */
  accessToken: string
  /** Backend HTTP server, i.e. `VITE_BASE_URL` */
  baseUrl: string
  /** Injectable `fetch`, for tests */
  fetchFn?: FetchLike
}

export const RESOLVE_FALLBACK_ERROR = 'Could not check this link'

/** The backend answers errors as `{ "error": "..." }`. */
const readError = async (response: Response): Promise<string | null> => {
  try {
    const body: unknown = await response.json()
    if (typeof body === 'object' && body !== null && 'error' in body) {
      const { error } = body as { error?: unknown }
      if (typeof error === 'string' && error.length > 0) return error
    }
  } catch {
    // Empty or non-JSON body: the caller falls back to a generic message.
  }
  return null
}

const isResolvedFeedSource = (body: unknown): body is ResolvedFeedSource =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as { platform_id?: unknown }).platform_id === 'string' &&
  typeof (body as { display_name?: unknown }).display_name === 'string'

/**
 * Asks the backend to turn a pasted YouTube link, @handle or podcast feed link into a channel id or feed URL,
 * with a name and recent items. Throws an `Error` carrying the server's message (or a generic one).
 */
export async function resolveFeedSource({
  url,
  accessToken,
  baseUrl,
  fetchFn = (input, init) => fetch(input, init)
}: ResolveFeedSourceOptions): Promise<ResolvedFeedSource> {
  let response: Response
  try {
    response = await fetchFn(`${baseUrl}/api/feed-sources/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ url: url.trim() })
    })
  } catch {
    throw new Error(RESOLVE_FALLBACK_ERROR)
  }

  if (!response.ok) {
    throw new Error((await readError(response)) ?? RESOLVE_FALLBACK_ERROR)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error(RESOLVE_FALLBACK_ERROR)
  }
  if (!isResolvedFeedSource(body)) throw new Error(RESOLVE_FALLBACK_ERROR)
  return { ...body, recent_items: Array.isArray(body.recent_items) ? body.recent_items : [] }
}
