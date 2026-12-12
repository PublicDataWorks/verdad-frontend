import { useMemo } from 'react'
import { useFilters } from './useFilterOptions'
import type { ResolvedFilters } from './useResolvedFilters'
import type { ChannelFilters } from '@/types/channel'
import { channelRpcFilter } from '@/utils/channelFilters'

/**
 * A channel's saved filters as the `p_filter` of `get_snippets`. Same readiness rule as `useResolvedFilters`:
 * while source types are saved and the filter options (which hold each source's type) load, `isReady` is false,
 * so the first request is never unfiltered. If the options fail, the types are ignored.
 */
export function useChannelRpcFilter(
  filters: ChannelFilters | undefined,
  language: string
): { filter: Partial<ResolvedFilters>; isReady: boolean } {
  const { data, isError } = useFilters(language)
  const options = data?.sources
  const hasTypes = Boolean(filters?.sourceTypes?.length)

  const filter = useMemo(
    () =>
      filters ? channelRpcFilter(hasTypes && options ? filters : { ...filters, sourceTypes: [] }, options ?? []) : {},
    [filters, hasTypes, options]
  )

  return { filter, isReady: Boolean(filters) && (!hasTypes || options !== undefined || isError) }
}
