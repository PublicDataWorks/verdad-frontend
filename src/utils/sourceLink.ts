import type { SnippetSource } from '@/types/source'
import { formatOffset } from './duration'

/** Returns the URL only when it is an absolute http(s) URL. Blocks `javascript:` and `data:` links from RSS. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const { protocol } = new URL(url)
    return protocol === 'http:' || protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

export interface LinkBack {
  kind: 'youtube' | 'podcast'
  /** Safe link to the original, or null when there is none. */
  href: string | null
  /** Clip start within the original ("12:34"), or null when unknown. */
  offsetLabel: string | null
}

/** What to show to link a clip back to its original video or episode. Null for radio or an unknown source. */
export function getLinkBack(source: SnippetSource | null | undefined): LinkBack | null {
  if (!source || source.source_type === 'radio') return null
  return {
    kind: source.source_type,
    href: safeExternalUrl(source.original_url),
    offsetLabel: formatOffset(source.original_offset_seconds)
  }
}
