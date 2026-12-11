import { useFilters } from './useFilterOptions'
import useSnippetFilters from './useSnippetFilters'
import type { SnippetFilters } from './useSnippetFilters'
import { resolveSourceCodes } from '@/utils/sourceFilter'

export type ResolvedFilters = Omit<SnippetFilters, 'sourceTypes' | 'editingChannelId'>

/**
 * The URL filters ready for the RPCs: selected source types are turned into source codes and `sourceTypes`
 * and `editingChannelId` are removed, so the backend never sees them. `isReady` is false only while types are selected and the filter
 * options (which hold each source's type) are still loading; pass it as `enabled` so the first request is not
 * unfiltered. If the options fail to load, the types are ignored and the selected sources are sent as they are.
 */
export function useResolvedFilters(language: string): { filters: ResolvedFilters; isReady: boolean } {
  const { filters } = useSnippetFilters()
  const { data, isError } = useFilters(language)
  // `editingChannelId` is UI state (`?channel=`), not a filter: never sent to an RPC.
  const { sourceTypes, editingChannelId, ...rest } = filters
  const hasTypes = sourceTypes.length > 0
  const options = data?.sources

  // Query keys hash by value, so a new array on each render does not refetch.
  const sources = hasTypes && options ? resolveSourceCodes(rest.sources, sourceTypes, options) : rest.sources

  return {
    filters: { ...rest, sources },
    isReady: !hasTypes || options !== undefined || isError
  }
}
