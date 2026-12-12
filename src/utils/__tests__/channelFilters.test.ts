import { describe, expect, it } from 'vitest'
import type { SnippetFilters } from '@/hooks/useSnippetFilters'
import type { ChannelSummary } from '@/types/channel'
import {
  canSaveAsChannel,
  channelRpcFilter,
  channelToSearchParams,
  countNewSince,
  earlierDividerIndex,
  findFilterDrift,
  groupChannels,
  isNewSince,
  summarizeChannelFilters,
  toChannelFilters,
  validateChannelForm
} from '../channelFilters'
import type { ChipCopy } from '../channelFilters'
import { NO_SOURCE_SENTINEL } from '../sourceFilter'

const urlFilters = (overrides: Partial<SnippetFilters> = {}): SnippetFilters => ({
  languages: [],
  states: [],
  sources: [],
  sourceTypes: [],
  labels: [],
  labeledBy: [],
  starredBy: [],
  upvotedBy: [],
  ...overrides
})

const options = [
  { value: 'WAQI', label: 'Radio Mambí - WAQI' },
  { value: 'VOZ', label: 'Voz Libre TV', type: 'youtube' as const },
  { value: 'ANAL', label: 'El Análisis', type: 'youtube' as const },
  { value: 'POD', label: 'Sin Filtro', type: 'podcast' as const }
]

describe('toChannelFilters', () => {
  it('keeps the six saved keys and drops personal, trending, search, order, channel and empty values', () => {
    const result = toChannelFilters(
      urlFilters({
        languages: ['spanish'],
        states: [],
        sources: ['WAQI'],
        sourceTypes: ['youtube'],
        labels: ['l1'],
        politicalSpectrum: 'center',
        starredBy: ['by_me'],
        labeledBy: ['by_others'],
        upvotedBy: ['by_me'],
        timespan: '30d',
        focusedTopic: 't1',
        searchTerm: 'asilo',
        order_by: 'upvotes',
        editingChannelId: 'c1'
      })
    )
    expect(result).toEqual({
      languages: ['spanish'],
      sources: ['WAQI'],
      sourceTypes: ['youtube'],
      labels: ['l1'],
      politicalSpectrum: 'center'
    })
  })

  it('gives an empty object for empty filters', () => {
    expect(toChannelFilters(urlFilters())).toEqual({})
  })
})

describe('channelRpcFilter', () => {
  it.each([
    ['no types: sources unchanged', { sources: ['WAQI'] }, ['WAQI']],
    ['types only: every code of those types', { sourceTypes: ['youtube' as const] }, ['VOZ', 'ANAL']],
    ['types and a matching source', { sourceTypes: ['youtube' as const], sources: ['VOZ', 'WAQI'] }, ['VOZ']],
    ['types and no matching source', { sourceTypes: ['podcast' as const], sources: ['WAQI'] }, ['POD']]
  ])('%s', (_name, filters, expected) => {
    const result = channelRpcFilter(filters, options)
    expect(result.sources).toEqual(expected)
    expect(result).not.toHaveProperty('sourceTypes')
  })

  it('sends the sentinel when the types have no sources at all', () => {
    expect(channelRpcFilter({ sourceTypes: ['podcast'] }, options.slice(0, 2)).sources).toEqual([NO_SOURCE_SENTINEL])
  })

  it('copies the other keys and leaves empty ones out', () => {
    expect(
      channelRpcFilter({ languages: ['spanish'], states: [], labels: ['l1'], politicalSpectrum: 'right' }, options)
    ).toEqual({ languages: ['spanish'], labels: ['l1'], politicalSpectrum: 'right' })
  })
})

describe('channelToSearchParams', () => {
  it('writes the saved filters, search and order, and adds channel', () => {
    const params = channelToSearchParams({
      id: 'c1',
      filters: { states: ['Texas', 'Florida'], sourceTypes: ['youtube'], politicalSpectrum: 'left' },
      search_term: 'asilo',
      order_by: 'upvotes'
    })
    expect(params.toString()).toBe(
      'states=Texas%2CFlorida&sourceTypes=youtube&politicalSpectrum=left&order_by=upvotes&searchTerm=asilo&channel=c1'
    )
  })

  it('leaves the default order and an empty search out', () => {
    const params = channelToSearchParams({ id: 'c1', filters: {}, search_term: '', order_by: 'latest' })
    expect(params.toString()).toBe('channel=c1')
  })
})

describe('canSaveAsChannel', () => {
  it('is false with nothing set and with personal filters only', () => {
    expect(canSaveAsChannel(urlFilters())).toBe(false)
    expect(canSaveAsChannel(urlFilters({ starredBy: ['by_me'], upvotedBy: ['by_others'] }))).toBe(false)
    expect(canSaveAsChannel(urlFilters({ searchTerm: '   ' }))).toBe(false)
  })

  it('is true for a saved filter or a search term alone', () => {
    expect(canSaveAsChannel(urlFilters({ states: ['Texas'] }))).toBe(true)
    expect(canSaveAsChannel(urlFilters({ searchTerm: 'asilo' }))).toBe(true)
  })
})

const copy: ChipCopy = {
  sourceTypes: { radio: 'Radio', youtube: 'YouTube', podcast: 'Podcast' },
  spectrum: { center: 'Center' },
  label: text => `Label: ${text}`,
  search: text => `Search: "${text}"`
}

describe('summarizeChannelFilters', () => {
  it('describes each key in sidebar order and the search term', () => {
    const chips = summarizeChannelFilters(
      {
        languages: ['spanish'],
        states: ['Texas'],
        sourceTypes: ['youtube'],
        sources: ['WAQI', 'GONE'],
        labels: ['l1', 'deleted'],
        politicalSpectrum: 'center'
      },
      ' asilo ',
      {
        language: 'spanish',
        copy,
        sourceOptions: options,
        languageOptions: [{ value: 'spanish', label: 'Español' }],
        labelNames: [{ id: 'l1', text: 'Immigration', text_spanish: 'Inmigración' }]
      }
    )
    expect(chips.map(chip => chip.text)).toEqual([
      'Español',
      'Texas',
      'YouTube',
      'Radio Mambí - WAQI',
      'GONE',
      'Label: Inmigración',
      'Center',
      'Search: "asilo"'
    ])
    expect(chips.find(chip => chip.value === 'GONE')?.missing).toBe(true)
    expect(chips.find(chip => chip.value === 'WAQI')).toMatchObject({ missing: false, sourceType: 'radio' })
  })

  it('shows codes and marks nothing missing while the options load', () => {
    const chips = summarizeChannelFilters({ sources: ['VOZ'], languages: ['arabic'] }, '', {
      language: 'english',
      copy
    })
    expect(chips).toEqual([
      { kind: 'language', value: 'arabic', text: 'Arabic' },
      { kind: 'source', value: 'VOZ', text: 'VOZ', sourceType: undefined, missing: false }
    ])
  })

  it('uses the English label text in English and gives no chips for empty filters', () => {
    const labelNames = [{ id: 'l1', text: 'Immigration', text_spanish: null }]
    expect(summarizeChannelFilters({ labels: ['l1'] }, '', { language: 'english', copy, labelNames })[0].text).toBe(
      'Label: Immigration'
    )
    expect(summarizeChannelFilters({}, '', { language: 'english', copy })).toEqual([])
  })

  it('adds one missing chip for labels deleted since the channel was saved', () => {
    const chips = summarizeChannelFilters({ labels: ['gone-1', 'gone-2'] }, '', {
      language: 'english',
      copy: { ...copy, deletedLabels: n => `${n} deleted labels` },
      labelNames: [],
      missingLabelCount: 2
    })
    expect(chips).toEqual([{ kind: 'label', value: 'deleted', text: '2 deleted labels', missing: true }])
  })
})

describe('findFilterDrift', () => {
  it('counts missing sources and labels', () => {
    expect(findFilterDrift({ filters: { sources: ['WAQI', 'GONE'] }, missing_label_count: 2 }, options)).toBe(3)
  })

  it('counts only labels while the options load', () => {
    expect(findFilterDrift({ filters: { sources: ['GONE'] }, missing_label_count: 1 }, undefined)).toBe(1)
    expect(findFilterDrift({ filters: { sources: ['GONE'] }, missing_label_count: 0 }, undefined)).toBe(0)
  })
})

describe('groupChannels', () => {
  const entry = (id: string, role: ChannelSummary['my_role']) => ({ id, my_role: role })

  it('groups by role, keeps order and leaves unknown roles out', () => {
    const groups = groupChannels([
      entry('a', 'member'),
      entry('b', 'owner'),
      entry('c', 'published'),
      entry('d', 'owner'),
      entry('e', null)
    ])
    expect(groups.mine.map(c => c.id)).toEqual(['b', 'd'])
    expect(groups.shared.map(c => c.id)).toEqual(['a'])
    expect(groups.published.map(c => c.id)).toEqual(['c'])
  })

  it('gives empty groups for an empty list', () => {
    expect(groupChannels([])).toEqual({ mine: [], shared: [], published: [] })
  })
})

const rows = (times: string[]) => times.map(recorded_at => ({ recorded_at }))

describe('countNewSince', () => {
  const seen = '2026-12-10T12:00:00Z'

  it('is null for a channel never opened', () => {
    expect(countNewSince(rows(['2026-12-11T00:00:00Z']), null)).toBeNull()
  })

  it('counts 0, some, and caps a full page', () => {
    expect(countNewSince(rows(['2026-12-09T00:00:00Z']), seen)).toEqual({ count: 0, capped: false })
    expect(countNewSince(rows(['2026-12-11T00:00:00Z', '2026-12-09T00:00:00Z']), seen)).toEqual({
      count: 1,
      capped: false
    })
    const all = rows(Array.from({ length: 20 }, () => '2026-12-11T00:00:00Z'))
    expect(countNewSince(all, seen)).toEqual({ count: 20, capped: true })
  })
})

describe('isNewSince and earlierDividerIndex', () => {
  const seen = '2026-12-10T12:00:00Z'
  const feed = rows(['2026-12-11T00:00:00Z', '2026-12-10T13:00:00Z', '2026-12-09T00:00:00Z', '2026-12-08T00:00:00Z'])

  it('marks rows after the previous visit, never on a first visit', () => {
    expect(isNewSince(feed[0], seen)).toBe(true)
    expect(isNewSince(feed[2], seen)).toBe(false)
    expect(isNewSince(feed[0], null)).toBe(false)
  })

  it('puts the divider before the first older row, only after a new one', () => {
    expect(earlierDividerIndex(feed, seen)).toBe(2)
    expect(earlierDividerIndex(feed.slice(2), seen)).toBe(-1)
    expect(earlierDividerIndex(feed.slice(0, 2), seen)).toBe(-1)
    expect(earlierDividerIndex(feed, null)).toBe(-1)
  })
})

describe('validateChannelForm', () => {
  it('requires a name after trimming', () => {
    expect(validateChannelForm({ name: '  ', description: '' })).toEqual({ name: 'nameRequired' })
  })

  it('applies the 80 and 500 limits to trimmed text', () => {
    expect(validateChannelForm({ name: ` ${'a'.repeat(80)} `, description: 'b'.repeat(500) })).toEqual({})
    expect(validateChannelForm({ name: 'a'.repeat(81), description: 'b'.repeat(501) })).toEqual({
      name: 'nameTooLong',
      description: 'descriptionTooLong'
    })
  })
})
