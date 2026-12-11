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
