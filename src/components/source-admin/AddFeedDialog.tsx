import type { FormEvent } from 'react'
import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SourceBadge } from '@/components/SourceBadge'
import Spinner from '@/components/Spinner'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useAddFeedSource, useResolveFeedSource } from '@/hooks/useSourceAdmin'
import { cn } from '@/lib/utils'
import type { Language } from '@/providers/language'
import { useLanguage } from '@/providers/language'
import type { ResolvedFeedSource, SourceStatsRow } from '@/types/sourceAdmin'
import { FEED_DEFAULT_CAP_HOURS, SOURCE_LANGUAGES } from '@/types/sourceAdmin'
import { formatOffset } from '@/utils/duration'
import { getErrorMessage, translateResolveError, translateSourceError } from '@/utils/errors'
import { localeFor } from '@/utils/relativeTime'
import type { AddFeedForm } from '@/utils/sourceAdmin'
import {
  REASON_MAX_LENGTH,
  describeItemRate,
  detectLinkKind,
  findExistingSource,
  formatHours,
  validateAddFeed
} from '@/utils/sourceAdmin'
import AdminExternalLink from './AdminExternalLink'
import FieldError from './FieldError'
import FormAlert from './FormAlert'
import LanguagePicker from './LanguagePicker'
import StateInput from './StateInput'
import PrimaryButton from './PrimaryButton'

const MAX_RECENT_ITEMS = 5

interface ReviewForm extends AddFeedForm {
  locationState: string
}

const formFor = (resolved: ResolvedFeedSource): ReviewForm => ({
  displayName: resolved.display_name ?? '',
  languages: SOURCE_LANGUAGES.some(code => code === resolved.language) && resolved.language ? [resolved.language] : [],
  locationState: '',
  reason: ''
})

const shortDate = (iso: string | null, language: Language): string | null => {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(localeFor(language), { month: 'short', day: 'numeric' }).format(date)
}

interface HoursEstimateProps {
  resolved: ResolvedFeedSource
  language: Language
}

const HoursEstimate = ({ resolved, language }: HoursEstimateProps) => {
  const t = translations[language].sourceAdmin.add
  const hours = resolved.expected_hours_per_day
  if (hours === null) {
    // YouTube feeds carry no durations, so only the number of new videos is known.
    const rate = describeItemRate(resolved.items_per_day, language)
    const kind = resolved.type === 'youtube' ? 'video' : 'episode'
    return (
      <div className='grid gap-1 text-sm'>
        <p>
          {rate ? t.expectedItems(rate.count, kind, rate.per) : t.hoursUnknown} {t.limit(FEED_DEFAULT_CAP_HOURS)}
        </p>
        {rate && <p className='text-muted-foreground'>{t.lengthsUnknown}</p>}
      </div>
    )
  }
  const over = hours > FEED_DEFAULT_CAP_HOURS
  const width = `${Math.min(hours / FEED_DEFAULT_CAP_HOURS, 1) * 100}%`
  return (
    <div className='grid gap-2'>
      <p className='text-sm'>
        {t.expectedHours(formatHours(hours, language))} {t.limit(FEED_DEFAULT_CAP_HOURS)}
      </p>
      <div className='h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800' aria-hidden>
        <div className={cn('h-full rounded-full', over ? 'bg-amber-500' : 'bg-blue-600')} style={{ width }} />
      </div>
      {over && (
        <div className='flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200'>
          <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
          <span>{t.overLimit(formatHours(hours, language), FEED_DEFAULT_CAP_HOURS)}</span>
        </div>
      )}
    </div>
  )
}

interface AddFeedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** To spot duplicates before calling the RPC */
  existing: SourceStatsRow[]
  onShowExisting: (sourceId: string) => void
  onAdded: (sourceId: string) => void
}

/** Paste a YouTube or podcast link, check it with the backend, review and add. */
const AddFeedDialog = ({ open, onOpenChange, existing, onShowExisting, onAdded }: AddFeedDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].sourceAdmin
  const a = t.add
  const [url, setUrl] = useState('')
  const [resolveError, setResolveError] = useState<string | null>(null)
  const [resolved, setResolved] = useState<ResolvedFeedSource | null>(null)
  const [form, setForm] = useState<ReviewForm>({ displayName: '', languages: [], locationState: '', reason: '' })
  const [showErrors, setShowErrors] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const resolve = useResolveFeedSource()
  const add = useAddFeedSource()
  const busy = resolve.isPending || add.isPending

  const reset = () => {
    setUrl('')
    setResolveError(null)
    setResolved(null)
    setShowErrors(false)
    setServerError(null)
    resolve.reset()
    add.reset()
  }

  const onOpenChangeAndReset = (next: boolean) => {
    if (busy) return
    if (!next) reset()
    onOpenChange(next)
  }

  const onCheck = (event: FormEvent) => {
    event.preventDefault()
    if (url.trim().length === 0) return
    setResolveError(null)
    resolve.mutate(url, {
      onSuccess: result => {
        setResolved(result)
        setForm(formFor(result))
        setShowErrors(false)
        setServerError(null)
      },
      // Known codes get translated copy; else the server's (English) sentence, else our own.
      onError: err => setResolveError(translateResolveError(err, t.errors, a.resolveFailed))
    })
  }

  const duplicate = resolved ? findExistingSource(existing, resolved.type, resolved.platform_id) : undefined
  const errors = showErrors ? validateAddFeed(form) : {}
  const errorText = (field: keyof AddFeedForm) => {
    const key = errors[field]
    return key ? t.errors[key] : undefined
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!resolved || duplicate) return
    setShowErrors(true)
    setServerError(null)
    if (Object.keys(validateAddFeed(form)).length > 0) return
    add.mutate(
      {
        type: resolved.type,
        platformId: resolved.platform_id,
        displayName: form.displayName,
        reason: form.reason,
        locationState: form.locationState,
        languages: form.languages,
        homepageUrl: resolved.homepage_url
      },
      {
        onSuccess: source => {
          toast({ description: a.added(source.display_name || form.displayName.trim()), duration: 6000 })
          reset()
          onOpenChange(false)
          onAdded(source.id)
        },
        onError: err => setServerError(translateSourceError(getErrorMessage(err, t.errors.generic), t.errors))
      }
    )
  }

  const linkKind = detectLinkKind(url)

  return (
    <Dialog open={open} onOpenChange={onOpenChangeAndReset}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{a.title}</DialogTitle>
          <DialogDescription>{resolved ? a.goesLive(FEED_DEFAULT_CAP_HOURS) : a.intro}</DialogDescription>
        </DialogHeader>

        {resolved ? (
          <form onSubmit={onSubmit} noValidate aria-busy={add.isPending} className='grid gap-4'>
            <div aria-live='polite' className='grid gap-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2'>
                  <SourceBadge type={resolved.type} language={language} />
                  <span className='font-semibold'>{resolved.display_name}</span>
                </div>
                <AdminExternalLink href={resolved.homepage_url} language={language}>
                  {t.menu.website}
                </AdminExternalLink>
              </div>

              <HoursEstimate resolved={resolved} language={language} />

              <div className='grid gap-1'>
                <h3 className='text-sm font-medium'>{a.latest}</h3>
                {resolved.recent_items.length === 0 ? (
                  <p className='text-sm text-muted-foreground'>{a.noRecentItems}</p>
                ) : (
                  <ul className='grid gap-1 text-sm'>
                    {resolved.recent_items.slice(0, MAX_RECENT_ITEMS).map((item, index) => (
                      <li key={`${item.title}-${index}`} className='flex justify-between gap-3'>
                        <span className='min-w-0 truncate' title={item.title ?? undefined}>
                          {item.title ?? a.untitled}
                        </span>
                        <span className='shrink-0 tabular-nums text-muted-foreground'>
                          {[shortDate(item.published_at, language), formatOffset(item.duration_seconds)]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {duplicate && (
                <div
                  role='alert'
                  className='flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200'
                >
                  <span>{a.alreadyAdded(duplicate.source.display_name, t.status[duplicate.source.status])}</span>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    onClick={() => {
                      const { id } = duplicate.source
                      onOpenChangeAndReset(false)
                      onShowExisting(id)
                    }}
                  >
                    {a.showExisting}
                  </Button>
                </div>
              )}
            </div>

            <div className='grid gap-1.5'>
              <Label htmlFor='feed-name'>
                {a.nameLabel}
                <span aria-hidden> *</span>
              </Label>
              <Input
                id='feed-name'
                value={form.displayName}
                onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))}
                required
                aria-invalid={Boolean(errorText('displayName'))}
                aria-describedby={errorText('displayName') ? 'feed-name-error' : undefined}
              />
              <FieldError id='feed-name-error' message={errorText('displayName')} />
            </div>

            <div className='grid gap-1.5'>
              <span className='text-sm font-medium leading-none'>
                {a.languagesLabel}
                <span aria-hidden> *</span>
              </span>
              <LanguagePicker
                id='feed-languages'
                label={a.languagesLabel}
                value={form.languages}
                onChange={languages => setForm(current => ({ ...current, languages }))}
                language={language}
                describedBy={errorText('languages') ? 'feed-languages-error' : undefined}
              />
              <FieldError id='feed-languages-error' message={errorText('languages')} />
            </div>

            <div className='grid gap-1.5'>
              <Label htmlFor='feed-state'>{a.stateLabel}</Label>
              <StateInput
                id='feed-state'
                value={form.locationState}
                onChange={value => setForm(current => ({ ...current, locationState: value }))}
                language={language}
                describedBy='feed-state-help'
              />
              <p id='feed-state-help' className='text-xs text-muted-foreground'>
                {a.stateHelp}
              </p>
            </div>

            <div className='grid gap-1.5'>
              <Label htmlFor='feed-reason'>
                {a.reasonLabel}
                <span aria-hidden> *</span>
              </Label>
              <Textarea
                id='feed-reason'
                value={form.reason}
                onChange={event => setForm(current => ({ ...current, reason: event.target.value }))}
                required
                aria-invalid={Boolean(errorText('reason'))}
                aria-describedby={errorText('reason') ? 'feed-reason-error' : undefined}
              />
              <span className='text-right text-xs text-muted-foreground' aria-hidden>
                {form.reason.trim().length}/{REASON_MAX_LENGTH}
              </span>
              <FieldError id='feed-reason-error' message={errorText('reason')} />
            </div>

            <FormAlert message={serverError} />

            <DialogFooter className='gap-2'>
              <Button
                type='button'
                variant='outline'
                disabled={add.isPending}
                onClick={() => {
                  setResolved(null)
                  setServerError(null)
                }}
              >
                {a.back}
              </Button>
              <PrimaryButton type='submit' disabled={add.isPending || Boolean(duplicate)} aria-busy={add.isPending}>
                {add.isPending ? t.change.saving : a.submit}
              </PrimaryButton>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={onCheck} noValidate aria-busy={resolve.isPending} className='grid gap-4'>
            <div className='grid gap-1.5'>
              <Label htmlFor='feed-link'>{a.linkLabel}</Label>
              <Input
                id='feed-link'
                type='url'
                inputMode='url'
                value={url}
                onChange={event => setUrl(event.target.value)}
                readOnly={resolve.isPending}
                placeholder='https://www.youtube.com/@...'
                autoFocus
                aria-invalid={Boolean(resolveError)}
                aria-describedby={resolveError ? 'feed-link-help feed-link-error' : 'feed-link-help'}
              />
              <div id='feed-link-help' className='grid gap-0.5 text-xs text-muted-foreground'>
                {linkKind !== 'podcast' && <p>{a.linkHelpYoutube}</p>}
                {linkKind !== 'youtube' && <p>{a.linkHelpPodcast}</p>}
              </div>
            </div>
            <FieldError id='feed-link-error' message={resolveError ?? undefined} />
            <DialogFooter className='gap-2'>
              <Button
                type='button'
                variant='outline'
                disabled={resolve.isPending}
                onClick={() => onOpenChangeAndReset(false)}
              >
                {a.cancel}
              </Button>
              <PrimaryButton
                type='submit'
                disabled={resolve.isPending || url.trim().length === 0}
                aria-busy={resolve.isPending}
              >
                {resolve.isPending && <Spinner />}
                {resolve.isPending ? a.checking : a.check}
              </PrimaryButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default AddFeedDialog
