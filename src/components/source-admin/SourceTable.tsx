import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, MoreVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { translations } from '@/constants/translations'
import { cn } from '@/lib/utils'
import type { Language } from '@/providers/language'
import type { SourceStatsRow } from '@/types/sourceAdmin'
import type { SortDir, SortKey, StatsWindow, StatusAction } from '@/utils/sourceAdmin'
import { allowedActions, formatNumber, getSourceHealth, windowValues } from '@/utils/sourceAdmin'
import { safeExternalUrl } from '@/utils/sourceLink'
import RelativeTime from './RelativeTime'
import { SourceTypeIcon } from '@/components/SourceBadge'
import { HealthFlag, StatusBadge } from './SourceStatusBadge'
import { languageNames, sourceSubline } from './sourceLabels'

const LOADING_ROWS = 8

interface SourceTableProps {
  rows: SourceStatsRow[]
  isLoading: boolean
  sort: SortKey
  dir: SortDir
  window: StatsWindow
  language: Language
  onSort: (key: SortKey) => void
  onOpen: (sourceId: string) => void
  onAction: (row: SourceStatsRow, action: StatusAction) => void
}

interface SortHeaderProps {
  column: SortKey
  label: string
  hint?: string
  sort: SortKey
  dir: SortDir
  onSort: (key: SortKey) => void
  className?: string
}

const SortHeader = ({ column, label, hint, sort, dir, onSort, className }: SortHeaderProps) => {
  const active = sort === column
  const Icon = active ? (dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  const button = (
    <button
      type='button'
      onClick={() => onSort(column)}
      className='inline-flex items-center gap-1 rounded-sm hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    >
      {label}
      <Icon className={cn('h-3.5 w-3.5', active ? 'text-foreground' : 'text-muted-foreground/60')} aria-hidden />
    </button>
  )
  return (
    <TableHead
      scope='col'
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
      className={className}
    >
      {hint ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent className='max-w-xs font-normal'>{hint}</TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
    </TableHead>
  )
}

const HintHeader = ({ label, hint, className }: { label: string; hint: string; className?: string }) => (
  <TableHead scope='col' className={className}>
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type='button'
          className='cursor-help rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring'
        >
          {label}
        </button>
      </TooltipTrigger>
      <TooltipContent className='max-w-xs font-normal'>{hint}</TooltipContent>
    </Tooltip>
  </TableHead>
)

const LastWorked = ({ row, language }: { row: SourceStatsRow; language: Language }) => {
  const t = translations[language].sourceAdmin
  const health = getSourceHealth(row)
  if (row.source.type === 'radio') {
    if (row.source.status === 'candidate' && !row.last_recording_at) return <span>{t.notRecordingYet}</span>
    return <RelativeTime iso={row.last_recording_at} language={language} fallback={t.nothingIn30Days} />
  }
  let second: ReactNode = null
  if (health === 'failing') {
    second = <span className='text-amber-700 dark:text-amber-400'>{t.failedChecks(row.consecutive_failures)}</span>
  } else if (row.last_recording_at) {
    second = <RelativeTime iso={row.last_recording_at} language={language} render={t.lastAudioAgo} />
  } else if (row.last_success_at) {
    second = <span>{t.nothingIn30Days}</span>
  }
  return (
    <div className='flex flex-col'>
      <RelativeTime iso={row.last_success_at} language={language} render={t.checkedAgo} fallback={t.neverChecked} />
      {second && <span className='text-xs text-muted-foreground'>{second}</span>}
    </div>
  )
}

interface RowMenuProps {
  row: SourceStatsRow
  language: Language
  onOpen: (sourceId: string) => void
  onAction: (row: SourceStatsRow, action: StatusAction) => void
}

export const RowMenu = ({ row, language, onOpen, onAction }: RowMenuProps) => {
  const t = translations[language].sourceAdmin
  const website = safeExternalUrl(row.source.homepage_url)
  const actions = allowedActions(row.source)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='h-8 w-8' aria-label={t.menu.open(row.source.display_name)}>
          <MoreVertical className='h-4 w-4' aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-60'>
        <DropdownMenuItem onSelect={() => onOpen(row.source.id)}>{t.menu.details}</DropdownMenuItem>
        {website && (
          <DropdownMenuItem asChild>
            <a href={website} target='_blank' rel='noopener noreferrer'>
              {t.menu.website}
              <span className='sr-only'> ({t.opensInNewTab})</span>
            </a>
          </DropdownMenuItem>
        )}
        {actions.length > 0 && <DropdownMenuSeparator />}
        {actions.map(({ action, blockedBy }) => (
          <DropdownMenuItem
            key={action}
            disabled={Boolean(blockedBy)}
            onSelect={() => onAction(row, action)}
            className={cn('flex-col items-start', action === 'remove' && 'text-red-700 dark:text-red-400')}
          >
            <span>{t.menu[action]}</span>
            {blockedBy && (
              <span className='text-xs text-muted-foreground'>
                {blockedBy === 'candidate' ? t.candidateHint : t.retiredRadioHint}
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const SourceTable = ({ rows, isLoading, sort, dir, window, language, onSort, onOpen, onAction }: SourceTableProps) => {
  const t = translations[language].sourceAdmin
  const sortProps = { sort, dir, onSort }

  return (
    <div className='overflow-x-auto rounded-lg border bg-background'>
      <Table>
        <TableHeader className='sticky top-0 z-10 bg-background'>
          <TableRow className='hover:bg-transparent'>
            <SortHeader column='name' label={t.col.source} {...sortProps} />
            <TableHead scope='col' className='hidden md:table-cell'>
              {t.col.language}
            </TableHead>
            <SortHeader column='status' label={t.col.status} {...sortProps} />
            <SortHeader
              column='recordings'
              label={t.col.recordings}
              hint={t.colHint.recordings}
              className='text-right'
              {...sortProps}
            />
            <SortHeader
              column='hours'
              label={t.col.hours}
              hint={t.colHint.hours}
              className='hidden text-right md:table-cell'
              {...sortProps}
            />
            <SortHeader
              column='clips'
              label={t.col.clips}
              hint={t.colHint.clips}
              className='text-right'
              {...sortProps}
            />
            <HintHeader label={t.col.cap} hint={t.colHint.cap} className='hidden text-right md:table-cell' />
            <SortHeader column='lastWorked' label={t.col.lastWorked} {...sortProps} />
            <TableHead scope='col'>
              <span className='sr-only'>{t.col.actions}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading
            ? Array.from({ length: LOADING_ROWS }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={9}>
                    <Skeleton className='h-8 w-full' />
                  </TableCell>
                </TableRow>
              ))
            : rows.map(row => {
                const { source } = row
                const numbers = windowValues(row, window)
                const health = getSourceHealth(row)
                return (
                  <TableRow
                    key={source.id}
                    onClick={() => onOpen(source.id)}
                    className={cn('cursor-pointer', source.status === 'retired' && 'opacity-60')}
                  >
                    <TableCell>
                      <div className='flex items-start gap-2'>
                        <SourceTypeIcon
                          type={source.type}
                          label={t.type[source.type]}
                          colored
                          className='mt-0.5 h-4 w-4'
                        />
                        <div className='min-w-0'>
                          <button
                            type='button'
                            className='text-left font-medium hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                            onClick={event => {
                              event.stopPropagation()
                              onOpen(source.id)
                            }}
                          >
                            {source.display_name}
                          </button>
                          <div className='text-xs text-muted-foreground'>{sourceSubline(source, language)}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='hidden md:table-cell'>{languageNames(source, language)}</TableCell>
                    <TableCell>
                      <div className='flex flex-wrap items-center gap-2'>
                        <StatusBadge status={source.status} language={language} />
                        <HealthFlag health={health} failures={row.consecutive_failures} language={language} />
                      </div>
                    </TableCell>
                    <TableCell className='text-right tabular-nums'>
                      {formatNumber(numbers.recordings, language)}
                    </TableCell>
                    <TableCell className='hidden text-right tabular-nums md:table-cell'>
                      {formatNumber(numbers.hours, language)}
                    </TableCell>
                    <TableCell className='whitespace-nowrap text-right tabular-nums'>
                      {formatNumber(numbers.clips, language)}
                      {numbers.publicClips > 0 && (
                        <span className='text-muted-foreground'> ({t.publicShort(numbers.publicClips)})</span>
                      )}
                    </TableCell>
                    <TableCell className='hidden text-right tabular-nums md:table-cell'>
                      {source.type === 'radio' ? (
                        <span className='text-muted-foreground'>-</span>
                      ) : row.max_hours_per_day === null ? (
                        t.noCap
                      ) : (
                        t.hoursPerDay(row.max_hours_per_day)
                      )}
                    </TableCell>
                    <TableCell className='whitespace-nowrap text-sm'>
                      <LastWorked row={row} language={language} />
                    </TableCell>
                    <TableCell onClick={event => event.stopPropagation()} className='w-10'>
                      <RowMenu row={row} language={language} onOpen={onOpen} onAction={onAction} />
                    </TableCell>
                  </TableRow>
                )
              })}
        </TableBody>
      </Table>
    </div>
  )
}

export default SourceTable
