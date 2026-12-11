import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { fetchSnippetSources } from '@/apis/source'
import type { SnippetSource } from '@/types/source'
import type { PaginatedResponse } from '@/types/snippet'
import { snippetKeys } from './useSnippets'

// Where a clip came from does not change once the clip exists.
const SOURCES_STALE_TIME = 1000 * 60 * 10

const sourcesQuery = (ids: string[]) => ({
  queryKey: snippetKeys.sources(ids),
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchSnippetSources(ids, signal),
  enabled: ids.length > 0,
  staleTime: SOURCES_STALE_TIME,
  retry: 1
})

const toMap = (sources: SnippetSource[] | undefined, into = new Map<string, SnippetSource>()) => {
  sources?.forEach(source => into.set(source.snippet_id, source))
  return into
}

let warned = false
// One warning per page load is enough; the UI falls back to the radio-style subtitle.
const warnOnce = (error: unknown) => {
  if (!warned) {
    warned = true
    console.warn('Could not load snippet sources:', error)
  }
}

/** Sources for a list of snippets, keyed by snippet id. Missing ids are unknown. */
export function useSnippetSources(ids: string[]) {
  const { data, isLoading, isError, error } = useQuery(sourcesQuery(ids))
  if (isError) warnOnce(error)
  const byId = useMemo(() => toMap(data), [data])
  return { byId, isLoading, isError }
}

/** Source of one snippet, or undefined while loading, on error or when unknown. */
export function useSnippetSource(id: string) {
  const ids = useMemo(() => (id ? [id] : []), [id])
  const { byId, isLoading } = useSnippetSources(ids)
  return { source: byId.get(id), isLoading }
}

/** Sources for every loaded page of an infinite list: one query per page, so a new page does not refetch old ones. */
export function usePagedSnippetSources(pages: PaginatedResponse[] | undefined): Map<string, SnippetSource> {
  const pageIds = useMemo(() => (pages ?? []).map(page => page.snippets.map(snippet => snippet.id)), [pages])
  return useQueries({
    queries: pageIds.map(sourcesQuery),
    combine: results => {
      const byId = new Map<string, SnippetSource>()
      results.forEach(result => {
        if (result.isError) warnOnce(result.error)
        toMap(result.data, byId)
      })
      return byId
    }
  })
}
