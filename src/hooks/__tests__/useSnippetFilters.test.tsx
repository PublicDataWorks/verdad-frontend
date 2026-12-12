import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import useSnippetFilters, { filtersToSearchParams } from '../useSnippetFilters'
import { channelToSearchParams } from '@/utils/channelFilters'

const withRouter =
  (initialEntry: string) =>
  ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>

// Exposes both the hook and the live URL so tests can assert on the search string it writes.
const useFiltersWithLocation = () => ({ ...useSnippetFilters(), search: useLocation().search })

describe('useSnippetFilters', () => {
  it('parses comma-separated and scalar params, defaulting timespan to 7d', () => {
    const { result } = renderHook(useFiltersWithLocation, {
      wrapper: withRouter('/search?languages=spanish,english&politicalSpectrum=center-left&order_by=upvotes')
    })

    expect(result.current.filters.languages).toEqual(['spanish', 'english'])
    expect(result.current.filters.politicalSpectrum).toBe('center-left')
    expect(result.current.filters.order_by).toBe('upvotes')
    expect(result.current.filters.timespan).toBe('7d')
    expect(result.current.filters.labels).toEqual([])
    expect(result.current.isEmpty()).toBe(false)
  })

  it.each(['/search', '/search?politicalSpectrum=center_left'])(
    'reads a missing or unknown political spectrum as undefined (%s)',
    path => {
      const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter(path) })

      expect(result.current.filters.politicalSpectrum).toBeUndefined()
    }
  )

  it('writes a filter to the URL and only serializes non-empty values', () => {
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter('/search') })

    expect(result.current.isEmpty()).toBe(true)

    act(() => {
      result.current.setFilter('states', ['CA', 'TX'])
    })

    expect(result.current.filters.states).toEqual(['CA', 'TX'])
    expect(result.current.search).toBe('?states=CA%2CTX')
    expect(result.current.isEmpty()).toBe(false)
  })

  it('clearAll keeps only order_by and searchTerm', () => {
    const { result } = renderHook(useFiltersWithLocation, {
      wrapper: withRouter('/search?labels=fraud&order_by=comments&searchTerm=border')
    })

    act(() => {
      result.current.clearAll()
    })

    expect(result.current.filters.labels).toEqual([])
    expect(result.current.filters.order_by).toBe('comments')
    expect(result.current.filters.searchTerm).toBe('border')
    expect(result.current.search).toBe('?order_by=comments&searchTerm=border')
  })
})

describe('useSnippetFilters sourceTypes', () => {
  it('parses known source types and drops unknown ones', () => {
    const { result } = renderHook(useFiltersWithLocation, {
      wrapper: withRouter('/search?sourceTypes=podcast,tv,youtube,podcast')
    })

    expect(result.current.filters.sourceTypes).toEqual(['youtube', 'podcast'])
    expect(result.current.isEmpty()).toBe(false)
  })

  it('reads a missing param as no types', () => {
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter('/search') })

    expect(result.current.filters.sourceTypes).toEqual([])
    expect(result.current.isEmpty()).toBe(true)
  })

  it('serializes source types only when non-empty', () => {
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter('/search') })

    act(() => {
      result.current.setFilters({ sourceTypes: ['youtube'], sources: ['VOZMEDIA'] })
    })
    expect(result.current.search).toBe('?sources=VOZMEDIA&sourceTypes=youtube')

    act(() => {
      result.current.setFilters({ sourceTypes: [], sources: [] })
    })
    expect(result.current.search).toBe('')
  })

  it('clearAll removes source types', () => {
    const { result } = renderHook(useFiltersWithLocation, {
      wrapper: withRouter('/search?sourceTypes=youtube&order_by=comments')
    })

    act(() => {
      result.current.clearAll()
    })

    expect(result.current.filters.sourceTypes).toEqual([])
    expect(result.current.search).toBe('?order_by=comments')
  })
})

describe('useSnippetFilters channel param', () => {
  it('parses channel into editingChannelId; it does not count as a filter', () => {
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter('/search?channel=c1') })

    expect(result.current.filters.editingChannelId).toBe('c1')
    expect(result.current.isEmpty()).toBe(true)
  })

  it('keeps channel through setFilter, setFilters and clearAll', () => {
    const { result } = renderHook(useFiltersWithLocation, {
      wrapper: withRouter('/search?states=Texas&channel=c1')
    })

    act(() => {
      result.current.setFilter('labels', ['l1'])
    })
    expect(result.current.search).toBe('?states=Texas&labels=l1&channel=c1')

    act(() => {
      result.current.setFilters({ states: [], languages: ['spanish'] })
    })
    expect(result.current.search).toBe('?languages=spanish&labels=l1&channel=c1')

    act(() => {
      result.current.clearAll()
    })
    expect(result.current.search).toBe('?channel=c1')
    expect(result.current.filters.editingChannelId).toBe('c1')
  })

  it('filtersToSearchParams matches what the hook writes', () => {
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter('/search') })
    const next = { ...result.current.filters, states: ['Florida'], politicalSpectrum: 'left' as const }

    act(() => {
      result.current.setFilters(next)
    })
    expect(result.current.search).toBe(`?${filtersToSearchParams(next).toString()}`)
  })

  it('reads a channel edit URL back as the saved filters', () => {
    const params = channelToSearchParams({
      id: 'c1',
      filters: { languages: ['spanish'], sources: ['VOZ'], sourceTypes: ['youtube'], labels: ['l1'] },
      search_term: 'asilo',
      order_by: 'comments'
    })
    const { result } = renderHook(useFiltersWithLocation, { wrapper: withRouter(`/search?${params.toString()}`) })

    expect(result.current.filters).toMatchObject({
      languages: ['spanish'],
      sources: ['VOZ'],
      sourceTypes: ['youtube'],
      labels: ['l1'],
      searchTerm: 'asilo',
      order_by: 'comments',
      editingChannelId: 'c1'
    })
  })
})
