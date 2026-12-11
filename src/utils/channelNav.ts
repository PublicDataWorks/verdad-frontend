import { SEARCH_PATH } from '@/constants/routes'

// Where the sidebar mode toggle sends people back to. Session-only: a new tab starts on plain search.
export const LAST_FILTERS_URL_KEY = 'verdad.lastFiltersUrl'
export const LAST_CHANNEL_ID_KEY = 'verdad.lastChannelId'

const read = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
  } catch {
    // Storage can be blocked (private mode); the toggle then falls back to the defaults.
  }
}

/**
 * Keeps the last filters URL (`/search?...`) without the `channel` param, so coming back to Filters never
 * reopens a channel edit. Anything that is not a search URL is ignored.
 */
export function rememberFiltersUrl(pathname: string, search: string): void {
  if (pathname !== SEARCH_PATH) return
  const params = new URLSearchParams(search)
  params.delete('channel')
  const query = params.toString()
  write(LAST_FILTERS_URL_KEY, query ? `${SEARCH_PATH}?${query}` : SEARCH_PATH)
}

/** The last filters URL of this session, or `/search`. Only `/search` URLs are trusted. */
export function lastFiltersUrl(): string {
  const stored = read(LAST_FILTERS_URL_KEY)
  if (stored && (stored === SEARCH_PATH || stored.startsWith(`${SEARCH_PATH}?`))) return stored
  return SEARCH_PATH
}

export function rememberChannelId(channelId: string | null): void {
  write(LAST_CHANNEL_ID_KEY, channelId)
}

export function lastChannelId(): string | null {
  return read(LAST_CHANNEL_ID_KEY)
}

/** Key under which the channel page keeps its scroll position while a snippet is open. */
export const channelScrollKey = (channelId: string) => `channelScrollPosition:${channelId}`

/** Key under which the channel page keeps my previous visit while a snippet is open, so "New" marks survive Back. */
export const channelPrevSeenKey = (channelId: string) => `channelPreviousSeenAt:${channelId}`
