import { useMemo, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import AddFeedDialog from '@/components/source-admin/AddFeedDialog'
import SourceAdminToolbar from '@/components/source-admin/SourceAdminToolbar'
import SourceDetailSheet from '@/components/source-admin/SourceDetailSheet'
import type { StatusTarget } from '@/components/source-admin/SourceStatusDialog'
import SourceStatusDialog from '@/components/source-admin/SourceStatusDialog'
import SourceTable from '@/components/source-admin/SourceTable'
import SuggestStationDialog from '@/components/source-admin/SuggestStationDialog'
import { Button } from '@/components/ui/button'
import { translations } from '@/constants/translations'
import { useSourceStats } from '@/hooks/useSourceAdmin'
import useSourceAdminFilters from '@/hooks/useSourceAdminFilters'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import type { SourceType } from '@/types/source'
import type { SourceStatsRow } from '@/types/sourceAdmin'
import { getErrorMessage, translateSourceError } from '@/utils/errors'
import type { SortKey, StatusAction } from '@/utils/sourceAdmin'
import { filterSourceRows, needsAttention, sortSourceRows } from '@/utils/sourceAdmin'
import PrimaryButton from '@/components/source-admin/PrimaryButton'

const EMPTY_ROWS: SourceStatsRow[] = []

/** Admin page: every source VERDAD listens to, with numbers, health, and add / pause / resume / remove. */
const SourceAdmin = () => {
  const { language } = useLanguage()
  const t = translations[language]
  const ta = t.sourceAdmin
  const { filters, setFilters, clearFilters, openSource, closeSource } = useSourceAdminFilters()
  const { data, isLoading, isError, error, refetch, isFetching } = useSourceStats()
  const rows = data ?? EMPTY_ROWS
  const [addOpen, setAddOpen] = useState(false)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [statusTarget, setStatusTarget] = useState<StatusTarget | null>(null)

  const visibleRows = useMemo(
    () => sortSourceRows(filterSourceRows(rows, filters), filters.sort, filters.dir, filters.window),
    [rows, filters]
  )
  const typeCounts = useMemo(() => {
    const counts: Record<SourceType | 'all', number> = { all: rows.length, radio: 0, youtube: 0, podcast: 0 }
    rows.forEach(row => {
      counts[row.source.type] += 1
    })
    return counts
  }, [rows])
  const attentionCount = useMemo(() => rows.filter(needsAttention).length, [rows])
  const openRow = filters.source ? rows.find(row => row.source.id === filters.source) : undefined

  const onSort = (key: SortKey) => {
    if (filters.sort === key) setFilters({ dir: filters.dir === 'asc' ? 'desc' : 'asc' })
    else setFilters({ sort: key, dir: 'asc' })
  }
  const onAction = (row: SourceStatsRow, action: StatusAction) => setStatusTarget({ row, action })

  let content = null
  if (isError) {
    content = (
      <div role='alert' className='grid gap-2 rounded-lg border bg-background p-6'>
        <p className='font-medium'>{ta.loadError}</p>
        <p className='text-sm text-muted-foreground'>
          {translateSourceError(getErrorMessage(error, ta.errors.generic), ta.errors)}
        </p>
        <div>
          <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
            {t.retry}
          </Button>
        </div>
      </div>
    )
  } else if (!isLoading && rows.length === 0) {
    content = <p className='rounded-lg border bg-background p-6 text-sm'>{ta.empty}</p>
  } else if (!isLoading && visibleRows.length === 0) {
    content = (
      <div className='flex flex-wrap items-center gap-3 rounded-lg border bg-background p-6 text-sm'>
        <span>{ta.noMatch}</span>
        <Button type='button' variant='outline' size='sm' onClick={clearFilters}>
          {t.clearFilters}
        </Button>
      </div>
    )
  } else {
    content = (
      <SourceTable
        rows={visibleRows}
        isLoading={isLoading}
        sort={filters.sort}
        dir={filters.dir}
        window={filters.window}
        language={language}
        onSort={onSort}
        onOpen={openSource}
        onAction={onAction}
      />
    )
  }

  return (
    <div className='h-[calc(-60px+100svh)] overflow-y-auto bg-background-gray-light'>
      <div className='mx-auto grid max-w-7xl gap-4 px-4 py-6'>
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>{ta.title}</h1>
            <p className='text-sm text-muted-foreground'>{ta.intro}</p>
          </div>
          <div className='flex flex-wrap gap-2'>
            <PrimaryButton type='button' onClick={() => setAddOpen(true)}>
              <Plus className='mr-1 h-4 w-4' aria-hidden />
              {ta.addFeed}
            </PrimaryButton>
            <Button type='button' variant='outline' className='bg-background' onClick={() => setSuggestOpen(true)}>
              {ta.suggestStation}
            </Button>
            <Button
              type='button'
              variant='outline'
              size='icon'
              className='bg-background'
              aria-label={ta.refresh}
              title={ta.refresh}
              disabled={isFetching}
              aria-busy={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} aria-hidden />
            </Button>
          </div>
        </div>

        <SourceAdminToolbar
          filters={filters}
          onFiltersChange={setFilters}
          typeCounts={typeCounts}
          attentionCount={attentionCount}
          language={language}
        />

        {!isLoading && !isError && rows.length > 0 && (
          <p className='text-sm text-muted-foreground' aria-live='polite'>
            {ta.count(visibleRows.length)}
            {attentionCount > 0 && ` · ${ta.attentionCount(attentionCount)}`}
          </p>
        )}

        {content}
      </div>

      <AddFeedDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        existing={rows}
        onShowExisting={openSource}
        onAdded={openSource}
      />
      <SuggestStationDialog open={suggestOpen} onOpenChange={setSuggestOpen} />
      <SourceStatusDialog target={statusTarget} onClose={() => setStatusTarget(null)} />
      <SourceDetailSheet row={openRow} language={language} onClose={closeSource} onAction={onAction} />
    </div>
  )
}

export default SourceAdmin
