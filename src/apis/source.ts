import { timedRpc } from '@/lib/timedRpc'
import type { SnippetSource, SnippetSourcesResponse } from '@/types/source'

/** `get_snippet_sources` accepts at most this many ids per call. */
export const SNIPPET_SOURCES_MAX_IDS = 200

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size))

/**
 * Where each snippet came from (radio, YouTube or podcast) and the link back to the original. Ids the backend
 * does not know are missing from the result. Makes no call for an empty list and splits long lists into calls
 * of at most `SNIPPET_SOURCES_MAX_IDS` ids.
 */
export const fetchSnippetSources = async (ids: string[], abortSignal?: AbortSignal): Promise<SnippetSource[]> => {
  const uniqueIds = [...new Set(ids)]
  if (uniqueIds.length === 0) return []

  const responses = await Promise.all(
    chunk(uniqueIds, SNIPPET_SOURCES_MAX_IDS).map(batch =>
      timedRpc<SnippetSourcesResponse | null>('get_snippet_sources', { p_snippet_ids: batch }, { abortSignal })
    )
  )

  return responses.flatMap(({ data }) =>
    Object.entries(data ?? {}).map(([snippetId, source]) => ({ ...source, snippet_id: snippetId }))
  )
}
