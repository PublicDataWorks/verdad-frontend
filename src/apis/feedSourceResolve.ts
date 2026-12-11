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

/** Machine-readable codes the resolver sends as `error` next to an English `message`. */
export const RESOLVE_ERROR_CODES = ['invalid_url', 'blocked_url', 'not_found', 'upstream_error'] as const
export type ResolveErrorCode = (typeof RESOLVE_ERROR_CODES)[number]

/**
 * A failed resolve. `message` is the server's English sentence (or a generic one); `code` is set when the server
 * sent a known code, `status` when it answered at all. The UI turns `code` and `status` into translated copy.
 */
export class ResolveFeedSourceError extends Error {
  readonly code: ResolveErrorCode | null

  readonly status: number | null

  constructor(message: string, code: ResolveErrorCode | null = null, status: number | null = null) {
    super(message)
    this.name = 'ResolveFeedSourceError'
    this.code = code
    this.status = status
  }
}

const isResolveErrorCode = (value: unknown): value is ResolveErrorCode =>
  RESOLVE_ERROR_CODES.some(code => code === value)

const nonEmpty = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null)

/**
 * The backend answers errors as `{ "error": "<code>", "message": "<English text>" }`, or `{ "error": "<text>" }`
 * for 401 and 403.
 */
const readError = async (response: Response): Promise<ResolveFeedSourceError> => {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    // Empty or non-JSON body: fall back to a generic message.
  }
  const { error, message } = (typeof body === 'object' && body !== null ? body : {}) as {
    error?: unknown
    message?: unknown
  }
  const code = isResolveErrorCode(error) ? error : null
  const text = nonEmpty(message) ?? (code ? null : nonEmpty(error)) ?? RESOLVE_FALLBACK_ERROR
  return new ResolveFeedSourceError(text, code, response.status)
}

const isResolvedFeedSource = (body: unknown): body is ResolvedFeedSource =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as { platform_id?: unknown }).platform_id === 'string' &&
  ['string', 'object'].includes(typeof (body as { display_name?: unknown }).display_name)

/**
 * Asks the backend to turn a pasted YouTube link, @handle or podcast feed link into a channel id or feed URL,
 * with a name and recent items. Throws a `ResolveFeedSourceError` carrying the server's code and message.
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
    throw new ResolveFeedSourceError(RESOLVE_FALLBACK_ERROR)
  }

  if (!response.ok) {
    throw await readError(response)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ResolveFeedSourceError(RESOLVE_FALLBACK_ERROR, null, response.status)
  }
  if (!isResolvedFeedSource(body)) throw new ResolveFeedSourceError(RESOLVE_FALLBACK_ERROR, null, response.status)
  return { ...body, recent_items: Array.isArray(body.recent_items) ? body.recent_items : [] }
}
