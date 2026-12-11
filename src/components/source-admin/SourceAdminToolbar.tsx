import { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, Search } from 'lucide-react'
import RoundedToggleButton from '@/components/RoundedToggleButton'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { translations } from '@/constants/translations'
import type { SourceAdminFilters } from '@/hooks/useSourceAdminFilters'
import type { Language } from '@/providers/language'
import type { SourceType } from '@/types/source'
import { SOURCE_TYPES } from '@/types/source'
import type { SourceStatus } from '@/types/sourceAdmin'
import { SOURCE_STATUSES } from '@/types/sourceAdmin'

const SEARCH_DEBOUNCE_MS = 200

interface SourceAdminToolbarProps {
  filters: SourceAdminFilters
  onFiltersChange: (updates: Partial<SourceAdminFilters>, options?: { replace?: boolean }) => void
  typeCounts: Record<SourceType | 'all', number>
  attentionCount: number
  language: Language
}

const SourceAdminToolbar = ({
  filters,
  onFiltersChange,
  typeCounts,
  attentionCount,
  language
}: SourceAdminToolbarProps) => {
  const t = translations[language].sourceAdmin
  const [query, setQuery] = useState(filters.q)

  // Follow outside changes (e.g. "Clear filters") without fighting the debounce while typing.
  useEffect(() => {
    setQuery(current => (current.trim() === filters.q.trim() ? current : filters.q))
  }, [filters.q])

  useEffect(() => {
    if (query.trim() === filters.q.trim()) return undefined
    const timer = window.setTimeout(() => onFiltersChange({ q: query }, { replace: true }), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  const statusLabel = filters.status ? t.status[filters.status] : t.allStatuses

  return (
    <div className='flex flex-wrap items-center gap-3'>
      <div className='relative w-full sm:w-64'>
        <Search className='pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' aria-hidden />
        <Input
          type='search'
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchLabel}
          className='bg-background pl-8'
        />
      </div>

      <div role='group' aria-label={t.typeFilterLabel} className='flex flex-wrap gap-2'>
        <RoundedToggleButton
          label={`${t.allTypes} (${typeCounts.all})`}
          isActive={filters.type === null}
          onClick={() => onFiltersChange({ type: null })}
        />
        {SOURCE_TYPES.map(type => (
          <RoundedToggleButton
            key={type}
            label={`${t.type[type]} (${typeCounts[type]})`}
            isActive={filters.type === type}
            onClick={() => onFiltersChange({ type: filters.type === type ? null : type })}
          />
        ))}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant='outline' size='sm' className='gap-1 bg-background'>
            <span className='text-muted-foreground'>{t.statusFilter}:</span>
            <span>{statusLabel}</span>
            <ChevronDown className='h-4 w-4' aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start'>
          <DropdownMenuRadioGroup
            value={filters.status ?? 'all'}
            onValueChange={value => onFiltersChange({ status: value === 'all' ? null : (value as SourceStatus) })}
          >
            <DropdownMenuRadioItem value='all'>{t.allStatuses}</DropdownMenuRadioItem>
            {SOURCE_STATUSES.map(status => (
              <DropdownMenuRadioItem key={status} value={status}>
                {t.status[status]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {(attentionCount > 0 || filters.attention) && (
        <RoundedToggleButton
          label={`${t.needsAttention} · ${attentionCount}`}
          icon={<AlertTriangle className='mr-1 h-3.5 w-3.5' aria-hidden />}
          isActive={filters.attention}
          onClick={() => onFiltersChange({ attention: !filters.attention })}
        />
      )}

      <Tabs
        value={filters.window}
        onValueChange={value => onFiltersChange({ window: value === '30' ? '30' : '7' })}
        className='sm:ml-auto'
      >
        <TabsList aria-label={t.windowLabel}>
          <TabsTrigger value='7'>{t.last7Days}</TabsTrigger>
          <TabsTrigger value='30'>{t.last30Days}</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}

export default SourceAdminToolbar
