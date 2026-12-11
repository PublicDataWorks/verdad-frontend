import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { SourceType } from '@/types/source'
import { SOURCE_TYPES } from '@/types/source'
import type { SourceStatus } from '@/types/sourceAdmin'
import { SOURCE_STATUSES } from '@/types/sourceAdmin'
import type { SortDir, SortKey, StatsWindow } from '@/utils/sourceAdmin'

export interface SourceAdminFilters {
  q: string
  type: SourceType | null
  status: SourceStatus | null
  attention: boolean
  sort: SortKey
  dir: SortDir
  window: StatsWindow
  /** Id of the source whose detail sheet is open */
  source: string | null
}

export const SOURCE_ADMIN_DEFAULTS: SourceAdminFilters = {
  q: '',
  type: null,
  status: null,
  attention: false,
  sort: 'name',
  dir: 'asc',
  window: '7',
  source: null
}

const SORT_KEYS: readonly SortKey[] = ['name', 'status', 'recordings', 'hours', 'clips', 'lastWorked']

const pick = <T extends string>(allowed: readonly T[], value: string | null): T | null =>
  allowed.find(entry => entry === value) ?? null

export const parseSourceAdminParams = (params: URLSearchParams): SourceAdminFilters => ({
  q: params.get('q') ?? '',
  type: pick(SOURCE_TYPES, params.get('type')),
  status: pick(SOURCE_STATUSES, params.get('status')),
  attention: params.get('attention') === '1',
  sort: pick(SORT_KEYS, params.get('sort')) ?? SOURCE_ADMIN_DEFAULTS.sort,
  dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
  window: params.get('window') === '30' ? '30' : '7',
  source: params.get('source') || null
})

/** Writes only the values that differ from the defaults, so a clean page has a clean URL. */
export const serializeSourceAdminParams = (filters: SourceAdminFilters): URLSearchParams => {
  const params = new URLSearchParams()
  const q = filters.q.trim()
  if (q) params.set('q', filters.q)
  if (filters.type) params.set('type', filters.type)
  if (filters.status) params.set('status', filters.status)
  if (filters.attention) params.set('attention', '1')
  if (filters.sort !== SOURCE_ADMIN_DEFAULTS.sort) params.set('sort', filters.sort)
  if (filters.dir !== SOURCE_ADMIN_DEFAULTS.dir) params.set('dir', filters.dir)
  if (filters.window !== SOURCE_ADMIN_DEFAULTS.window) params.set('window', filters.window)
  if (filters.source) params.set('source', filters.source)
  return params
}

/** URL state of the source admin page, so an admin can share a filtered view as a link. */
function useSourceAdminFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseSourceAdminParams(searchParams), [searchParams])

  const setFilters = useCallback(
    (updates: Partial<SourceAdminFilters>, { replace = false }: { replace?: boolean } = {}) => {
      setSearchParams(current => serializeSourceAdminParams({ ...parseSourceAdminParams(current), ...updates }), {
        replace
      })
    },
    [setSearchParams]
  )

  const clearFilters = useCallback(() => {
    setFilters({ q: '', type: null, status: null, attention: false })
  }, [setFilters])

  const isFiltered =
    filters.q.trim().length > 0 || filters.type !== null || filters.status !== null || filters.attention

  const openSource = useCallback((id: string) => setFilters({ source: id }), [setFilters])
  const closeSource = useCallback(() => setFilters({ source: null }), [setFilters])

  return { filters, setFilters, clearFilters, isFiltered, openSource, closeSource }
}

export default useSourceAdminFilters
