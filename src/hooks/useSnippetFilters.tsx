import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SOURCE_TYPES } from '@/types/source'
import type { SourceType } from '@/types/source'

export type Timespan = '24h' | '7d' | '30d' | '90d' | 'all'

// Values must match the CASE branches in the backend `get_snippets` SQL function.
export const POLITICAL_SPECTRUM_VALUES = ['left', 'center-left', 'center', 'center-right', 'right'] as const

export type PoliticalSpectrum = (typeof POLITICAL_SPECTRUM_VALUES)[number]

export interface SnippetFilters {
  languages: string[]
  states: string[]
  sources: string[]
  /** Kind of source (radio, YouTube, podcast). Client-only: resolved into `sources` before any RPC call. */
  sourceTypes: SourceType[]
  labels: string[]
  labeledBy: string[]
  starredBy: string[]
  politicalSpectrum?: PoliticalSpectrum
  order_by?: 'activities' | 'upvotes' | 'comments' | 'latest'
  upvotedBy: string[]
  searchTerm?: string
  timespan?: Timespan
  focusedTopic?: string // ID of the topic in Focus Mode
  /** The channel whose filters are being edited (`?channel=`). Never sent to an RPC and not a filter. */
  editingChannelId?: string
}

const parseArrayParam = (param: string | null): string[] => (param ? param.split(',') : [])

// `get` returns null for a missing param; the slider needs undefined ("All") for that and for unknown values.
const parsePoliticalSpectrum = (param: string | null): PoliticalSpectrum | undefined =>
  POLITICAL_SPECTRUM_VALUES.find(value => value === param)

// Unknown values are dropped, like parsePoliticalSpectrum does.
const parseSourceTypes = (param: string | null): SourceType[] =>
  SOURCE_TYPES.filter(type => parseArrayParam(param).includes(type))

const setArrayParam = (newParams: URLSearchParams, key: string, value: string[] | undefined) => {
  if (value && value.length > 0) {
    newParams.set(key, value.join(','))
  }
}

/** The query string `useSnippetFilters` writes for these filters (only non-empty values, `channel` last). */
export function filtersToSearchParams(filters: Partial<SnippetFilters>): URLSearchParams {
  const newParams = new URLSearchParams()

  setArrayParam(newParams, 'languages', filters.languages)
  setArrayParam(newParams, 'states', filters.states)
  setArrayParam(newParams, 'sources', filters.sources)
  setArrayParam(newParams, 'sourceTypes', filters.sourceTypes)
  setArrayParam(newParams, 'labels', filters.labels)
  setArrayParam(newParams, 'labeledBy', filters.labeledBy)
  setArrayParam(newParams, 'starredBy', filters.starredBy)
  setArrayParam(newParams, 'upvotedBy', filters.upvotedBy)

  if (filters.politicalSpectrum) {
    newParams.set('politicalSpectrum', filters.politicalSpectrum)
  }

  if (filters.order_by) {
    newParams.set('order_by', filters.order_by)
  }

  if (filters.searchTerm) {
    newParams.set('searchTerm', filters.searchTerm.trim())
  }

  if (filters.timespan && filters.timespan !== '7d') {
    newParams.set('timespan', filters.timespan)
  }

  if (filters.focusedTopic) {
    newParams.set('focusedTopic', filters.focusedTopic)
  }

  if (filters.editingChannelId) {
    newParams.set('channel', filters.editingChannelId)
  }

  return newParams
}

function useSnippetFilters() {
  const [searchParams, setSearchParams] = useSearchParams()

  const languages = parseArrayParam(searchParams.get('languages'))
  const states = parseArrayParam(searchParams.get('states'))
  const sources = parseArrayParam(searchParams.get('sources'))
  const sourceTypes = parseSourceTypes(searchParams.get('sourceTypes'))
  const labels = parseArrayParam(searchParams.get('labels'))
  const labeledBy = parseArrayParam(searchParams.get('labeledBy'))
  const starredBy = parseArrayParam(searchParams.get('starredBy'))
  const politicalSpectrum = parsePoliticalSpectrum(searchParams.get('politicalSpectrum'))
  const orderBy = searchParams.get('order_by') as SnippetFilters['order_by']
  const upvotedBy = parseArrayParam(searchParams.get('upvotedBy'))
  const searchTerm = searchParams.get('searchTerm') as SnippetFilters['searchTerm']
  const timespan = (searchParams.get('timespan') as SnippetFilters['timespan']) || '7d'
  const focusedTopic = searchParams.get('focusedTopic') as SnippetFilters['focusedTopic']

  const editingChannelId = searchParams.get('channel') || undefined

  const setSnippetFilters = useCallback(
    (filters: SnippetFilters) => {
      setSearchParams(filtersToSearchParams(filters))
    },
    [setSearchParams]
  )

  const filters = {
    languages,
    states,
    sources,
    sourceTypes,
    labels,
    labeledBy,
    starredBy,
    politicalSpectrum,
    order_by: orderBy,
    upvotedBy,
    searchTerm,
    timespan,
    focusedTopic,
    editingChannelId
  }

  const isEmpty = useCallback(
    () =>
      languages.length === 0 &&
      states.length === 0 &&
      sources.length === 0 &&
      sourceTypes.length === 0 &&
      labels.length === 0 &&
      labeledBy.length === 0 &&
      starredBy.length === 0 &&
      upvotedBy.length === 0 &&
      !politicalSpectrum,
    [languages, states, sources, sourceTypes, labels, labeledBy, starredBy, politicalSpectrum, upvotedBy]
  )

  const setFilter = useCallback(
    (category: keyof SnippetFilters, values: SnippetFilters[keyof SnippetFilters]) => {
      setSnippetFilters({ ...filters, [category]: values })
    },
    [setSnippetFilters, filters]
  )

  // Set multiple filters at once to avoid race conditions
  const setFilters = useCallback(
    (updates: Partial<SnippetFilters>) => {
      setSnippetFilters({ ...filters, ...updates })
    },
    [setSnippetFilters, filters]
  )

  const clearAll = useCallback(() => {
    const newParams = new URLSearchParams()
    if (orderBy) {
      newParams.set('order_by', orderBy)
    }
    if (searchTerm) {
      newParams.set('searchTerm', searchTerm)
    }
    if (editingChannelId) {
      newParams.set('channel', editingChannelId)
    }
    setSearchParams(newParams)
  }, [setSearchParams, orderBy, searchTerm, editingChannelId])

  return {
    filters,
    setFilter,
    setFilters,
    clearAll,
    isEmpty
  }
}

export default useSnippetFilters
