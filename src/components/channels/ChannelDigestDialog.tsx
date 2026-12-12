import type { FormEvent } from 'react'
import { useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import FormAlert from '@/components/source-admin/FormAlert'
import PrimaryButton from '@/components/source-admin/PrimaryButton'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE_SIZE } from '@/constants'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useChannelStarred, useSetChannelDigest } from '@/hooks/useChannels'
import type { ResolvedFilters } from '@/hooks/useResolvedFilters'
import { useSnippets } from '@/hooks/useSnippets'
import { useLanguage } from '@/providers/language'
import type { Channel, DigestContent, DigestFrequency } from '@/types/channel'
import { buildChannelDigest } from '@/utils/channelDigest'
import { translateChannelError } from '@/utils/errors'
import ChannelDigestPreview from './ChannelDigestPreview'

interface ChannelDigestDialogProps {
  channel: Channel
  rpcFilter: Partial<ResolvedFilters>
  ready: boolean
  onClose: () => void
}

const radioClasses = 'h-4 w-4 accent-blue-600'

/** My digest settings for this channel and a preview built in the browser. Nothing is sent in v1. */
const ChannelDigestDialog = ({ channel, rpcFilter, ready, onClose }: ChannelDigestDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const td = t.digest
  const [frequency, setFrequency] = useState<DigestFrequency>(channel.digest?.frequency ?? 'off')
  const [weekday, setWeekday] = useState<number>(channel.digest?.weekday ?? 1)
  const [content, setContent] = useState<DigestContent>(channel.digest?.content ?? 'starred_and_new')
  const [serverError, setServerError] = useState<string | null>(null)
  const { mutate, isPending } = useSetChannelDigest()

  // Same queries (and cache entries) as the channel page: the starred section and page 0 of the latest feed.
  const starred = useChannelStarred(channel, rpcFilter, language, ready)
  const latest = useSnippets({
    pageSize: PAGE_SIZE,
    filters: rpcFilter,
    language,
    orderBy: 'latest',
    searchTerm: channel.search_term,
    enabled: ready && content === 'starred_and_new'
  })

  // With "Off", show the weekly preview greyed out so people see what they would get.
  const previewFrequency = frequency === 'daily' ? 'daily' : 'weekly'
  const latestRows = latest.data?.pages[0]?.snippets
  const digest = useMemo(
    () =>
      buildChannelDigest({
        channel,
        starred: starred.data?.snippets ?? [],
        latest: latestRows ?? [],
        frequency: previewFrequency,
        content,
        now: new Date(),
        language,
        origin: window.location.origin
      }),
    [channel, starred.data, latestRows, previewFrequency, content, language]
  )
  const previewLoading = !ready || starred.isLoading || (content === 'starred_and_new' && latest.isLoading)
  const previewError = starred.isError || (content === 'starred_and_new' && latest.isError)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    mutate(
      { id: channel.id, frequency, weekday, content },
      {
        onSuccess: () => {
          toast({ description: t.toast.digestSaved, duration: 5000 })
          onClose()
        },
        onError: err => setServerError(translateChannelError(err, t.errors))
      }
    )
  }

  const frequencies: [DigestFrequency, string][] = [
    ['off', td.off],
    ['daily', td.daily],
    ['weekly', td.weekly]
  ]
  const contents: [DigestContent, string][] = [
    ['starred_and_new', td.starredAndNew],
    ['starred', td.starredOnly]
  ]

  let preview = null
  if (previewLoading) preview = <Skeleton className='h-32 w-full' />
  else if (previewError) preview = <p className='rounded-md border p-3 text-sm text-destructive'>{td.error}</p>
  else preview = <ChannelDigestPreview digest={digest} frequency={previewFrequency} />

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <form onSubmit={onSubmit} noValidate aria-busy={isPending} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{td.title}</DialogTitle>
            <DialogDescription>{td.description}</DialogDescription>
          </DialogHeader>

          <fieldset className='grid gap-2'>
            <legend className='mb-1 text-sm font-medium'>{td.frequency}</legend>
            <div className='flex flex-wrap gap-4'>
              {frequencies.map(([value, label]) => (
                <label key={value} className='flex items-center gap-2 text-sm'>
                  <input
                    type='radio'
                    name='digest-frequency'
                    value={value}
                    checked={frequency === value}
                    onChange={() => setFrequency(value)}
                    className={radioClasses}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {frequency === 'weekly' && (
            <div className='grid gap-2'>
              <Label htmlFor='digest-weekday'>{td.weekday}</Label>
              <select
                id='digest-weekday'
                value={weekday}
                onChange={event => setWeekday(Number(event.target.value))}
                className='h-9 w-48 rounded-md border border-input bg-transparent px-3 text-sm dark:bg-zinc-900'
              >
                {td.weekdays.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
          )}

          <fieldset className='grid gap-2' disabled={frequency === 'off'}>
            <legend className='mb-1 text-sm font-medium'>{td.include}</legend>
            <div className='flex flex-wrap gap-4'>
              {contents.map(([value, label]) => (
                <label key={value} className='flex items-center gap-2 text-sm'>
                  <input
                    type='radio'
                    name='digest-content'
                    value={value}
                    checked={content === value}
                    onChange={() => setContent(value)}
                    className={radioClasses}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <p className='flex items-start gap-1.5 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-900 dark:bg-blue-950 dark:text-blue-200'>
            <Info className='mt-0.5 h-3.5 w-3.5 shrink-0' aria-hidden />
            {td.previewOnly}
          </p>

          <div className='grid gap-2'>
            <p className='text-sm font-medium'>{td.preview}</p>
            {frequency === 'off' && <p className='text-xs text-text-secondary'>{td.chooseFrequency}</p>}
            <div aria-live='polite' className={frequency === 'off' ? 'pointer-events-none select-none opacity-50' : ''}>
              {preview}
            </div>
          </div>

          <FormAlert message={serverError} />

          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' disabled={isPending} onClick={onClose}>
              {t.cancel}
            </Button>
            <PrimaryButton type='submit' disabled={isPending} aria-busy={isPending}>
              {isPending ? t.saving : td.save}
            </PrimaryButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ChannelDigestDialog
