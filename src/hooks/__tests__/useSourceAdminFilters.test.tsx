import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import useSourceAdminFilters, { SOURCE_ADMIN_DEFAULTS } from '../useSourceAdminFilters'

const withRouter =
  (initialEntry: string) =>
  ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>

const useWithLocation = () => ({ ...useSourceAdminFilters(), search: useLocation().search })

describe('useSourceAdminFilters', () => {
  it('uses the defaults for a clean URL', () => {
    const { result } = renderHook(useWithLocation, { wrapper: withRouter('/admin/sources') })
    expect(result.current.filters).toEqual(SOURCE_ADMIN_DEFAULTS)
    expect(result.current.isFiltered).toBe(false)
  })

  it('parses every param and drops unknown values', () => {
    const { result } = renderHook(useWithLocation, {
      wrapper: withRouter(
        '/admin/sources?q=mambi&type=youtube&status=paused&attention=1&sort=clips&dir=desc&window=30&source=s1'
      )
    })
    expect(result.current.filters).toEqual({
      q: 'mambi',
      type: 'youtube',
      status: 'paused',
      attention: true,
      sort: 'clips',
      dir: 'desc',
      window: '30',
      source: 's1'
    })
    expect(result.current.isFiltered).toBe(true)

    const { result: bad } = renderHook(useWithLocation, {
      wrapper: withRouter('/admin/sources?type=tv&status=gone&sort=nope&dir=up&window=90')
    })
    expect(bad.current.filters).toEqual(SOURCE_ADMIN_DEFAULTS)
  })

  it('writes only non-default values and keeps the other params', () => {
    const { result } = renderHook(useWithLocation, { wrapper: withRouter('/admin/sources?status=paused') })
    act(() => result.current.setFilters({ type: 'podcast', sort: 'name', window: '7' }))
    expect(result.current.search).toBe('?type=podcast&status=paused')

    act(() => result.current.setFilters({ window: '30', dir: 'desc' }))
    expect(result.current.search).toBe('?type=podcast&status=paused&dir=desc&window=30')
  })

  it('clears the filters but keeps sort, window and the open source', () => {
    const { result } = renderHook(useWithLocation, {
      wrapper: withRouter('/admin/sources?q=x&type=radio&attention=1&sort=hours&window=30&source=s1')
    })
    act(() => result.current.clearFilters())
    expect(result.current.search).toBe('?sort=hours&window=30&source=s1')
  })

  it('opens and closes a source', () => {
    const { result } = renderHook(useWithLocation, { wrapper: withRouter('/admin/sources') })
    act(() => result.current.openSource('abc'))
    expect(result.current.filters.source).toBe('abc')
    expect(result.current.search).toBe('?source=abc')
    act(() => result.current.closeSource())
    expect(result.current.search).toBe('')
  })
})
