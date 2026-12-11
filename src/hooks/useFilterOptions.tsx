// src/hooks/useFilters.ts
import { useQuery } from '@tanstack/react-query'
import { timedRpc } from '@/lib/timedRpc'
import type { SourceType } from '@/types/source'

export interface FilterOption {
  label: string
  value: string
}

/** A Source filter option. `type` is missing on backends older than VER-526; read it as 'radio'. */
export interface SourceFilterOption extends FilterOption {
  type?: SourceType
}

export interface LabelsResponse {
  items: FilterOption[]
  page_size: number
  total_pages: number
  current_page: number
}

export interface FilteringOptions {
  labels: LabelsResponse
  states: FilterOption[]
  sources: SourceFilterOption[]
  labeledBy: FilterOption[]
  languages: FilterOption[]
  starredBy: FilterOption[]
}

export const filterKeys = {
  all: ['filters'] as const,
  options: (language: string) => [...filterKeys.all, { language }] as const
}

export const fetchFilteringOptions = async (language = 'english'): Promise<FilteringOptions> => {
  const { data } = await timedRpc<FilteringOptions>('get_filtering_options', {
    p_language: language,
    p_label_page: 0,
    p_label_page_size: 1000
  })

  return data
}

export function useFilters(language = 'english') {
  return useQuery({
    queryKey: filterKeys.options(language),
    queryFn: () => fetchFilteringOptions(language),
    staleTime: 1000 * 60 * 5 // Optional: Cache data for 5 minutes
  })
}
