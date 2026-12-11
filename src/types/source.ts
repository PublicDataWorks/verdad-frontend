export type SourceType = 'radio' | 'youtube' | 'podcast'

export const SOURCE_TYPES: readonly SourceType[] = ['radio', 'youtube', 'podcast']

/**
 * One entry of `get_snippet_sources(p_snippet_ids uuid[])`. The RPC returns a jsonb object keyed by snippet id;
 * ids missing from it are unknown. `fetchSnippetSources` adds `snippet_id` from the key.
 */
export interface SnippetSource {
  snippet_id: string
  source_type: SourceType
  source_name: string
  source_code: string
  /** YouTube URL incl. `t=`, or the podcast episode page; null for radio. */
  original_url: string | null
  /** Clip start within the original, in seconds; null for radio. */
  original_offset_seconds: number | null
  item_title: string | null
  published_at: string | null
}

/** The raw value of `get_snippet_sources`, before `snippet_id` is added. */
export type SnippetSourcesResponse = Record<string, Omit<SnippetSource, 'snippet_id'>>
