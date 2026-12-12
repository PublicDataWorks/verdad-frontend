import type { ResolvedFilters } from '@/hooks/useResolvedFilters'
import type { SnippetFilters } from '@/hooks/useSnippetFilters'
import { filtersToSearchParams, POLITICAL_SPECTRUM_VALUES } from '@/hooks/useSnippetFilters'
import type { Language } from '@/providers/language'
import type {
  Channel,
  ChannelFilters,
  ChannelLabelName,
  ChannelOrderBy,
  ChannelSummary,
  ChannelRole
} from '@/types/channel'
import { CHANNEL_ORDERS } from '@/types/channel'
import type { SourceType } from '@/types/source'
import { SOURCE_TYPES } from '@/types/source'
import type { TypedSourceOption } from '@/utils/sourceFilter'
import { resolveSourceCodes } from '@/utils/sourceFilter'

/** The array keys a channel keeps. `politicalSpectrum` is the only scalar one. */
const SAVED_ARRAY_KEYS = ['languages', 'states', 'sources', 'sourceTypes', 'labels'] as const

export const CHANNEL_NAME_MAX = 80
export const CHANNEL_DESCRIPTION_MAX = 500
/** How many rows `useChannelNewCount` reads; a full page of newer rows shows as "20+". */
export const NEW_COUNT_PAGE_SIZE = 20

const nonEmpty = (values: string[] | undefined): string[] | undefined =>
  values && values.length > 0 ? [...values] : undefined

/**
 * The part of the URL filters a channel saves: languages, states, sources, source types, labels and the
 * political spectrum. Personal keys ("by me"), trending-card keys, search, order and `editingChannelId` are
 * dropped, and so are empty arrays.
 */
export function toChannelFilters(filters: Partial<SnippetFilters>): ChannelFilters {
  const result: ChannelFilters = {}
  SAVED_ARRAY_KEYS.forEach(key => {
    const values = nonEmpty(filters[key])
    if (values) (result as Record<string, string[]>)[key] = values
  })
  if (filters.politicalSpectrum && POLITICAL_SPECTRUM_VALUES.includes(filters.politicalSpectrum)) {
    result.politicalSpectrum = filters.politicalSpectrum
  }
  return result
}

/**
 * Saved filters -> the `p_filter` that `get_snippets` expects. Source types are resolved into source codes with
 * `resolveSourceCodes` (the same rule as the search page) and `sourceTypes` itself is never returned.
 */
export function channelRpcFilter(
  filters: ChannelFilters,
  sourceOptions: TypedSourceOption[]
): Partial<ResolvedFilters> {
  const sourceTypes = filters.sourceTypes ?? []
  const sources = filters.sources ?? []
  const resolved = sourceTypes.length > 0 ? resolveSourceCodes(sources, sourceTypes, sourceOptions) : sources

  const result: Partial<ResolvedFilters> = {}
  if (filters.languages?.length) result.languages = [...filters.languages]
  if (filters.states?.length) result.states = [...filters.states]
  if (resolved.length > 0) result.sources = resolved
  if (filters.labels?.length) result.labels = [...filters.labels]
  if (filters.politicalSpectrum) result.politicalSpectrum = filters.politicalSpectrum
  return result
}

const asOrderBy = (value: string | undefined): ChannelOrderBy =>
  CHANNEL_ORDERS.find(order => order === value) ?? 'latest'

/** `/search` query string that opens a channel's filters for editing (`channel=<id>` marks the edit). */
export function channelToSearchParams(
  channel: Pick<ChannelSummary, 'id' | 'filters' | 'search_term' | 'order_by'>
): URLSearchParams {
  const { filters } = channel
  const orderBy = asOrderBy(channel.order_by)
  return filtersToSearchParams({
    languages: filters.languages ?? [],
    states: filters.states ?? [],
    sources: filters.sources ?? [],
    sourceTypes: filters.sourceTypes ?? [],
    labels: filters.labels ?? [],
    politicalSpectrum: filters.politicalSpectrum,
    // `latest` is the default; leave it out of the URL like the sort menu does.
    order_by: orderBy === 'latest' ? undefined : orderBy,
    searchTerm: channel.search_term || undefined,
    editingChannelId: channel.id
  })
}

/** True when the URL holds something a channel can save: a saved filter key or a search term. */
export function canSaveAsChannel(filters: Partial<SnippetFilters>): boolean {
  return Object.keys(toChannelFilters(filters)).length > 0 || Boolean(filters.searchTerm?.trim())
}

export type FilterChipKind = 'language' | 'state' | 'sourceType' | 'source' | 'label' | 'politicalSpectrum' | 'search'

export interface FilterChip {
  kind: FilterChipKind
  value: string
  text: string
  /** Set for source types and for sources whose type is known, so the chip can show the icon. */
  sourceType?: SourceType
  /** True when a saved source or label no longer exists. */
  missing?: boolean
}

export interface ChipCopy {
  sourceTypes: Record<SourceType, string>
  spectrum: Record<string, string>
  label: (text: string) => string
  search: (text: string) => string
  /** Text of the one chip that stands for labels deleted since the channel was saved. */
  deletedLabels?: (n: number) => string
}

export interface SummaryContext {
  language: Language
  copy: ChipCopy
  /** Undefined while the filter options load: codes are shown as they are and none is marked missing. */
  sourceOptions?: (TypedSourceOption & { label?: string })[]
  languageOptions?: { value: string; label: string }[]
  /** Label names from `get_channel`, or the filter options' labels for unsaved filters. */
  labelNames?: (ChannelLabelName | { id: string; text: string; text_spanish?: string | null })[]
  /** `missing_label_count` from `get_channel`: shown as one struck-through chip when above zero. */
  missingLabelCount?: number
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

/** Read-only chips that describe a channel's filters, in sidebar order, plus the search term. */
export function summarizeChannelFilters(
  filters: ChannelFilters,
  searchTerm: string,
  { language, copy, sourceOptions, languageOptions, labelNames, missingLabelCount = 0 }: SummaryContext
): FilterChip[] {
  const chips: FilterChip[] = []
  filters.languages?.forEach(value => {
    const text = languageOptions?.find(option => option.value === value)?.label ?? capitalize(value)
    chips.push({ kind: 'language', value, text })
  })
  filters.states?.forEach(value => chips.push({ kind: 'state', value, text: value }))
  filters.sourceTypes
    ?.filter(type => SOURCE_TYPES.includes(type))
    .forEach(type => chips.push({ kind: 'sourceType', value: type, text: copy.sourceTypes[type], sourceType: type }))
  filters.sources?.forEach(code => {
    const option = sourceOptions?.find(entry => entry.value === code)
    chips.push({
      kind: 'source',
      value: code,
      text: option?.label ?? code,
      sourceType: option ? option.type ?? 'radio' : undefined,
      missing: sourceOptions !== undefined && !option
    })
  })
  filters.labels?.forEach(id => {
    const entry = labelNames?.find(name => name.id === id)
    if (!entry) return // A deleted label has no name; `missingLabelCount` adds one chip for all of them.
    const text = language === 'spanish' && entry.text_spanish ? entry.text_spanish : entry.text
    chips.push({ kind: 'label', value: id, text: copy.label(text) })
  })
  if (missingLabelCount > 0 && copy.deletedLabels) {
    chips.push({ kind: 'label', value: 'deleted', text: copy.deletedLabels(missingLabelCount), missing: true })
  }
  if (filters.politicalSpectrum) {
    const value = filters.politicalSpectrum
    chips.push({ kind: 'politicalSpectrum', value, text: copy.spectrum[value] ?? value })
  }
  const term = searchTerm.trim()
  if (term) chips.push({ kind: 'search', value: term, text: copy.search(term) })
  return chips
}

/**
 * How many saved values no longer exist: saved source codes missing from the filter options plus the
 * channel's `missing_label_count`. Sources count only once the options have loaded.
 */
export function findFilterDrift(
  channel: Pick<Channel, 'filters' | 'missing_label_count'>,
  sourceOptions: TypedSourceOption[] | undefined
): number {
  const missingLabels = channel.missing_label_count || 0
  if (!sourceOptions) return missingLabels
  const known = new Set(sourceOptions.map(option => option.value))
  const missingSources = (channel.filters.sources ?? []).filter(code => !known.has(code)).length
  return missingSources + missingLabels
}

export interface ChannelGroups<T> {
  mine: T[]
  shared: T[]
  published: T[]
}

const GROUP_FOR_ROLE: Record<ChannelRole, keyof ChannelGroups<unknown>> = {
  owner: 'mine',
  member: 'shared',
  published: 'published'
}

/** Splits the list by my role, keeping its order. A published channel I own stays under "mine". */
export function groupChannels<T extends Pick<ChannelSummary, 'my_role'>>(channels: T[]): ChannelGroups<T> {
  const groups: ChannelGroups<T> = { mine: [], shared: [], published: [] }
  channels.forEach(channel => {
    const group = channel.my_role ? GROUP_FOR_ROLE[channel.my_role] : undefined
    if (group) groups[group].push(channel)
  })
  return groups
}

export interface NewCount {
  count: number
  /** True when every row read was newer, so the real number may be higher ("20+"). */
  capped: boolean
}

const isAfter = (iso: string | null | undefined, since: number) => {
  if (!iso) return false
  const time = new Date(iso).getTime()
  return !Number.isNaN(time) && time > since
}

/** Rows recorded after `lastSeenAt`. Null when the channel was never opened (show "not opened" instead). */
export function countNewSince(
  snippets: { recorded_at: string }[],
  lastSeenAt: string | null,
  pageSize: number = NEW_COUNT_PAGE_SIZE
): NewCount | null {
  if (!lastSeenAt) return null
  const since = new Date(lastSeenAt).getTime()
  if (Number.isNaN(since)) return null
  const count = snippets.filter(snippet => isAfter(snippet.recorded_at, since)).length
  return { count, capped: count >= pageSize && snippets.length >= pageSize }
}

/** True when the snippet was recorded after my previous visit. Never on a first visit (`null`). */
export function isNewSince(snippet: { recorded_at: string }, previousSeenAt: string | null): boolean {
  if (!previousSeenAt) return false
  const since = new Date(previousSeenAt).getTime()
  return !Number.isNaN(since) && isAfter(snippet.recorded_at, since)
}

/**
 * Index of the card that gets the "Earlier" divider above it: the first old card after at least one new card.
 * -1 when there is no new card, no old card, or no previous visit.
 */
export function earlierDividerIndex(snippets: { recorded_at: string }[], previousSeenAt: string | null): number {
  if (!previousSeenAt || snippets.length === 0) return -1
  if (!isNewSince(snippets[0], previousSeenAt)) return -1
  return snippets.findIndex(snippet => !isNewSince(snippet, previousSeenAt))
}

export type ChannelFormErrorKey = 'nameRequired' | 'nameTooLong' | 'descriptionTooLong'

export interface ChannelFormErrors {
  name?: ChannelFormErrorKey
  description?: ChannelFormErrorKey
}

/** Same limits as the `channels` table: name 1 to 80 characters after trimming, description up to 500. */
export function validateChannelForm({ name, description }: { name: string; description: string }): ChannelFormErrors {
  const errors: ChannelFormErrors = {}
  const trimmedName = name.trim()
  if (trimmedName.length === 0) errors.name = 'nameRequired'
  else if (trimmedName.length > CHANNEL_NAME_MAX) errors.name = 'nameTooLong'
  if (description.trim().length > CHANNEL_DESCRIPTION_MAX) errors.description = 'descriptionTooLong'
  return errors
}
