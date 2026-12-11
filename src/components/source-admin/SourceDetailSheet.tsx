import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { translations } from '@/constants/translations'
import { useSourceChanges } from '@/hooks/useSourceAdmin'
import { useUserName } from '@/hooks/useUsers'
import type { Language } from '@/providers/language'
import type { SourceChange, SourceStatsRow, SourceStatus } from '@/types/sourceAdmin'
import type { StatusAction } from '@/utils/sourceAdmin'
import { allowedActions, formatNumber, getSourceHealth } from '@/utils/sourceAdmin'
import AdminExternalLink from './AdminExternalLink'
import RelativeTime, { formatAbsolute } from './RelativeTime'
import { HealthFlag, StatusBadge } from './SourceStatusBadge'
import { SourceTypeIcon } from '@/components/SourceBadge'
import { languageNames } from './sourceLabels'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className='grid gap-2'>
    <h3 className='text-sm font-semibold'>{title}</h3>
    {children}
  </section>
)

const Facts = ({ children }: { children: ReactNode }) => (
  <dl className='grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm'>{children}</dl>
)

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className='text-muted-foreground'>{label}</dt>
    <dd className='min-w-0 break-words'>{children}</dd>
  </>
)

const PersonName = ({ id, language }: { id: string | null; language: Language }) => {
  const t = translations[language].sourceAdmin.detail
  const name = useUserName(id, { pdwLabel: t.byPdw, unknownLabel: t.unknownPerson })
  return name ? <span>{name}</span> : <Skeleton className='inline-block h-4 w-20 align-middle' />
}

const HistoryEntry = ({ change, language }: { change: SourceChange; language: Language }) => {
  const t = translations[language].sourceAdmin
  const label = (status: SourceStatus | null) => (status ? t.status[status] : '-')
  const what =
    change.action === 'added'
      ? t.detail.historyAdded
      : change.action === 'suggested'
        ? t.detail.historySuggested
        : t.detail.historyStatus(label(change.new_status), label(change.old_status))
  return (
    <li className='relative grid gap-0.5 border-l pb-4 pl-4 text-sm last:pb-0'>
      <span className='absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-zinc-400' aria-hidden />
      <span className='text-xs text-muted-foreground'>
        <time dateTime={change.changed_at}>{formatAbsolute(change.changed_at)}</time>
        {' · '}
        <PersonName id={change.changed_by} language={language} />
      </span>
      <span className='font-medium'>{what}</span>
      {change.reason && <q className='break-words text-muted-foreground'>{change.reason}</q>}
    </li>
  )
}

const History = ({ sourceId, language }: { sourceId: string; language: Language }) => {
  const t = translations[language]
  const { data, isLoading, isError, refetch } = useSourceChanges(sourceId)
  if (isLoading) {
    return (
      <div className='grid gap-2'>
        <Skeleton className='h-4 w-3/4' />
        <Skeleton className='h-4 w-1/2' />
        <Skeleton className='h-4 w-2/3' />
      </div>
    )
  }
  if (isError) {
    return (
      <div className='flex items-center gap-3 text-sm'>
        <span>{t.sourceAdmin.detail.historyError}</span>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          {t.retry}
        </Button>
      </div>
    )
  }
  if (!data || data.length === 0) {
    return <p className='text-sm text-muted-foreground'>{t.sourceAdmin.detail.historyEmpty}</p>
  }
  return (
    <ol className='ml-1.5 grid'>
      {data.map(change => (
        <HistoryEntry key={change.id} change={change} language={language} />
      ))}
    </ol>
  )
}

interface SourceDetailSheetProps {
  row: SourceStatsRow | undefined
  language: Language
  onClose: () => void
  onAction: (row: SourceStatsRow, action: StatusAction) => void
}

/** Details, numbers for both windows, health and change history of one source. */
const SourceDetailSheet = ({ row, language, onClose, onAction }: SourceDetailSheetProps) => {
  const t = translations[language].sourceAdmin
  const d = t.detail

  return (
    <Sheet open={Boolean(row)} onOpenChange={open => !open && onClose()}>
      <SheetContent side='right' className='w-full overflow-y-auto sm:max-w-lg'>
        {row && (
          <div className='grid gap-5'>
            <SheetHeader className='gap-2 pr-6'>
              <SheetTitle className='flex items-center gap-2'>
                <SourceTypeIcon type={row.source.type} colored className='h-4 w-4' />
                {row.source.display_name}
              </SheetTitle>
              <SheetDescription className='sr-only'>{d.description}</SheetDescription>
              <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
                <StatusBadge status={row.source.status} language={language} />
                <HealthFlag health={getSourceHealth(row)} failures={row.consecutive_failures} language={language} />
                <span>
                  {[t.type[row.source.type], languageNames(row.source, language), row.source.location_state]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <AdminExternalLink href={row.source.homepage_url} language={language}>
                {t.menu.website}
              </AdminExternalLink>
              <div className='flex flex-wrap gap-2'>
                {allowedActions(row.source).map(({ action, blockedBy }) => (
                  <div key={action} className='grid gap-1'>
                    <Button
                      type='button'
                      size='sm'
                      variant={action === 'remove' ? 'destructive' : 'outline'}
                      disabled={Boolean(blockedBy)}
                      aria-describedby={blockedBy ? `sheet-${action}-hint` : undefined}
                      onClick={() => onAction(row, action)}
                    >
                      {t.menu[action]}
                    </Button>
                    {blockedBy && (
                      <p id={`sheet-${action}-hint`} className='max-w-xs text-xs text-muted-foreground'>
                        {blockedBy === 'candidate' ? t.candidateHint : t.retiredRadioHint}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </SheetHeader>

            <Separator />

            <Section title={d.numbers}>
              <table className='w-full text-sm'>
                <thead>
                  <tr className='text-muted-foreground'>
                    <th scope='col' className='text-left font-normal'>
                      <span className='sr-only'>{d.numbers}</span>
                    </th>
                    <th scope='col' className='text-right font-normal'>
                      {d.last7Days}
                    </th>
                    <th scope='col' className='text-right font-normal'>
                      {d.last30Days}
                    </th>
                  </tr>
                </thead>
                <tbody className='tabular-nums'>
                  {(
                    [
                      [d.recordings, row.recordings_7d, row.recordings_30d],
                      [d.audioHours, row.audio_hours_7d, row.audio_hours_30d],
                      [d.clips, row.clips_7d, row.clips_30d],
                      [d.publicClips, row.public_clips_7d, row.public_clips_30d]
                    ] as const
                  ).map(([label, week, month]) => (
                    <tr key={label}>
                      <th scope='row' className='text-left font-normal'>
                        {label}
                      </th>
                      <td className='text-right'>{formatNumber(week, language)}</td>
                      <td className='text-right'>{formatNumber(month, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>

            <Separator />

            <Section title={d.health}>
              <Facts>
                <Fact label={d.lastAudio}>
                  <RelativeTime iso={row.last_recording_at} language={language} fallback={t.nothingIn30Days} />
                </Fact>
                {row.source.type !== 'radio' && (
                  <>
                    <Fact label={d.lastCheck}>
                      <RelativeTime iso={row.last_success_at} language={language} fallback={t.neverChecked} />
                    </Fact>
                    <Fact label={d.failedChecks}>{row.consecutive_failures}</Fact>
                    <Fact label={d.limit}>
                      {row.max_hours_per_day === null ? t.noCap : d.limitValue(row.max_hours_per_day)}
                    </Fact>
                  </>
                )}
                {row.source.last_error && getSourceHealth(row) === 'failing' && (
                  <Fact label={d.lastProblem}>
                    <span className='font-mono break-all text-xs'>{row.source.last_error}</span>
                  </Fact>
                )}
              </Facts>
            </Section>

            <Separator />

            <Section title={d.about}>
              <Facts>
                {row.source.code && <Fact label={d.code}>{row.source.code}</Fact>}
                {row.source.platform_id && (
                  <Fact
                    label={
                      row.source.type === 'youtube'
                        ? d.channelId
                        : row.source.type === 'podcast'
                          ? d.feedLink
                          : d.streamLink
                    }
                  >
                    <span className='break-all'>{row.source.platform_id}</span>
                  </Fact>
                )}
                <Fact label={d.addedBy}>
                  {row.source.added_by ? (
                    <>
                      <PersonName id={row.source.added_by} language={language} />
                      {' · '}
                    </>
                  ) : null}
                  {formatAbsolute(row.source.created_at)}
                </Fact>
                {row.source.added_reason && (
                  <Fact label={d.addedWhy}>
                    <q>{row.source.added_reason}</q>
                  </Fact>
                )}
                {row.source.status_reason && <Fact label={d.statusNote}>{row.source.status_reason}</Fact>}
              </Facts>
            </Section>

            <Separator />

            <Section title={d.history}>
              <History sourceId={row.source.id} language={language} />
            </Section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

export default SourceDetailSheet
