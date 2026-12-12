import type { ResolveErrorCode } from '@/apis/feedSourceResolve'
import { RESOLVE_FALLBACK_ERROR, ResolveFeedSourceError } from '@/apis/feedSourceResolve'

/**
 * The message of an `Error` or of a plain object with a string `message` (supabase-js throws a plain
 * `PostgrestError`), else `fallback`.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const { message } = err as { message?: unknown }
    if (typeof message === 'string' && message.length > 0) return message
  }
  return fallback
}

export type SourceErrorKey =
  | 'alreadyExists'
  | 'reasonRequired'
  | 'nameRequired'
  | 'notYoutubeChannel'
  | 'notFeedUrl'
  | 'candidateNeedsPdw'
  | 'adminOnly'
  | 'notFound'

// Messages raised by the backend admin RPCs (claude/ver-529-feed-admin-rpcs, get_source_stats). Prefix matches.
const SOURCE_ERROR_PATTERNS: readonly [string, SourceErrorKey][] = [
  ['This youtube source is already in VERDAD', 'alreadyExists'],
  ['This podcast source is already in VERDAD', 'alreadyExists'],
  ['This station is already in VERDAD', 'alreadyExists'],
  ['A reason is required', 'reasonRequired'],
  ['A name is required', 'nameRequired'],
  ['Not a YouTube channel id:', 'notYoutubeChannel'],
  ['Not a feed URL:', 'notFeedUrl'],
  ['A suggested station starts recording only after PDW tests its stream', 'candidateNeedsPdw'],
  ['Only admin users can', 'adminOnly'],
  ['No such source', 'notFound']
]

/** Maps a known backend message to translated copy; anything else is returned unchanged. */
export function translateSourceError(message: string, errors: Record<SourceErrorKey, string>): string {
  const match = SOURCE_ERROR_PATTERNS.find(([prefix]) => message.startsWith(prefix))
  return match ? errors[match[1]] : message
}

export type ResolveErrorKey =
  | 'resolveInvalidUrl'
  | 'resolveBlockedUrl'
  | 'resolveNotFound'
  | 'resolveUpstream'
  | 'signedOut'
  | 'adminOnly'

// `error` codes of POST /api/feed-sources/resolve (backend server/src/api/feedSources.ts).
const RESOLVE_CODE_KEYS: Record<ResolveErrorCode, ResolveErrorKey> = {
  invalid_url: 'resolveInvalidUrl',
  blocked_url: 'resolveBlockedUrl',
  not_found: 'resolveNotFound',
  upstream_error: 'resolveUpstream'
}

/**
 * Copy for a failed link check: a known code or a 401/403 becomes translated text; otherwise the server's own
 * (English) message, or `fallback` when there is none.
 */
export function translateResolveError(err: unknown, errors: Record<ResolveErrorKey, string>, fallback: string): string {
  if (err instanceof ResolveFeedSourceError) {
    if (err.code) return errors[RESOLVE_CODE_KEYS[err.code]]
    if (err.status === 401) return errors.signedOut
    if (err.status === 403) return errors.adminOnly
    if (err.message === RESOLVE_FALLBACK_ERROR) return fallback
  }
  return getErrorMessage(err, fallback)
}

export type ChannelErrorKey =
  | 'noAccount'
  | 'alreadyMember'
  | 'ownerSelf'
  | 'limit'
  | 'memberLimit'
  | 'invalidFilters'
  | 'adminOnly'
  | 'notFound'
  | 'ownerOnly'
  | 'notMember'
  | 'nameLength'
  | 'descriptionLength'
  | 'searchTooLong'
  | 'invalidSettings'
  | 'generic'

const CHANNEL_NOT_FOUND = 'Channel not found'

// Messages raised by the channel RPCs (backend `20261212100000_channels.sql`). Prefix matches; unknown ones become `generic`.
const CHANNEL_ERROR_PATTERNS: readonly [string, ChannelErrorKey][] = [
  ['No VERDAD account uses that email', 'noAccount'],
  ['That person is already in this channel', 'alreadyMember'],
  ['You already own this channel', 'ownerSelf'],
  ['You have reached the limit of 50 channels', 'limit'],
  ['This channel has reached the limit of 50 members', 'memberLimit'],
  ['Invalid channel filters', 'invalidFilters'],
  ['Only admin users can use channels', 'adminOnly'],
  ['Only logged-in users can call this function', 'adminOnly'],
  [CHANNEL_NOT_FOUND, 'notFound'],
  ['Only the channel owner can do this', 'ownerOnly'],
  ['That person is not in this channel', 'notMember'],
  ['A channel name must be 1 to 80 characters', 'nameLength'],
  ['A channel description must be at most 500 characters', 'descriptionLength'],
  ['A channel search term must be at most 200 characters', 'searchTooLong'],
  ['Invalid channel order', 'invalidSettings'],
  ['Invalid digest frequency', 'invalidSettings'],
  ['Invalid digest weekday', 'invalidSettings'],
  ['Invalid digest content', 'invalidSettings']
]

/** True for the error every channel RPC raises when the channel does not exist or I have no access. */
export function isChannelNotFound(err: unknown): boolean {
  return getErrorMessage(err, '').startsWith(CHANNEL_NOT_FOUND)
}

/** Translated copy for a failed channel RPC. Unknown messages get the generic text, never raw SQL errors. */
export function translateChannelError(err: unknown, errors: Record<ChannelErrorKey, string>): string {
  const message = getErrorMessage(err, '')
  const match = CHANNEL_ERROR_PATTERNS.find(([prefix]) => message.startsWith(prefix))
  return errors[match ? match[1] : 'generic']
}
