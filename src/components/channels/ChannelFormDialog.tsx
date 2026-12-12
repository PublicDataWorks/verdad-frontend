import type { FormEvent } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Info } from 'lucide-react'
import FieldError from '@/components/source-admin/FieldError'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { channelPath } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useCreateChannel, useUpdateChannel } from '@/hooks/useChannels'
import type { SnippetFilters } from '@/hooks/useSnippetFilters'
import { useLanguage } from '@/providers/language'
import type { Channel, ChannelOrderBy } from '@/types/channel'
import { CHANNEL_ORDERS } from '@/types/channel'
import {
  CHANNEL_DESCRIPTION_MAX,
  CHANNEL_NAME_MAX,
  toChannelFilters,
  validateChannelForm
} from '@/utils/channelFilters'
import { translateChannelError } from '@/utils/errors'
import ChannelFilterSummary from './ChannelFilterSummary'

interface ChannelFormDialogProps {
  mode: 'create' | 'edit'
  /** Create: the current URL filters; only the keys a channel keeps are saved. */
  filters?: SnippetFilters
  /** Create: snippets that match now, when the sidebar knows it. */
  matchCount?: number
  /** Edit: the channel to rename and describe. */
  channel?: Channel
  onClose: () => void
}

const asOrderBy = (value: string | undefined): ChannelOrderBy =>
  CHANNEL_ORDERS.find(order => order === value) ?? 'latest'

const hasPersonalFilters = (filters: SnippetFilters) =>
  filters.starredBy.length > 0 || filters.labeledBy.length > 0 || filters.upvotedBy.length > 0

/** "Save as channel" (from the filters sidebar) and "Channel details" (rename and describe). */
const ChannelFormDialog = ({ mode, filters, matchCount, channel, onClose }: ChannelFormDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const tf = t.form
  const navigate = useNavigate()
  const editing = mode === 'edit' ? channel : undefined
  const [name, setName] = useState(editing?.name ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [showErrors, setShowErrors] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const create = useCreateChannel()
  const update = useUpdateChannel()
  const isPending = create.isPending || update.isPending

  const errors = validateChannelForm({ name, description })
  const nameError = showErrors && errors.name ? tf[errors.name] : undefined
  const descriptionError = showErrors && errors.description ? tf[errors.description] : undefined

  const onError = (err: unknown) => setServerError(translateChannelError(err, t.errors))

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    setServerError(null)
    if (errors.name || errors.description) return

    if (mode === 'create' && filters) {
      create.mutate(
        {
          name,
          description,
          filters: toChannelFilters(filters),
          searchTerm: filters.searchTerm ?? '',
          orderBy: asOrderBy(filters.order_by)
        },
        {
          onSuccess: created => {
            toast({ description: t.toast.created, duration: 5000 })
            onClose()
            navigate(channelPath(created.id))
          },
          onError
        }
      )
      return
    }

    if (!editing) return
    update.mutate(
      {
        id: editing.id,
        input: {
          name,
          description,
          filters: editing.filters,
          searchTerm: editing.search_term,
          orderBy: editing.order_by
        }
      },
      {
        onSuccess: () => {
          toast({ description: t.toast.updated, duration: 5000 })
          onClose()
        },
        onError
      }
    )
  }

  const locale = language === 'spanish' ? 'es' : 'en'

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <form onSubmit={onSubmit} noValidate aria-busy={isPending} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{mode === 'create' ? tf.createTitle : tf.editTitle}</DialogTitle>
            <DialogDescription>{mode === 'create' ? tf.createDescription : tf.editDescription}</DialogDescription>
          </DialogHeader>

          <div className='grid gap-2'>
            <Label htmlFor='channel-name'>
              {tf.name} <span aria-hidden>*</span>
            </Label>
            <Input
              id='channel-name'
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder={tf.namePlaceholder}
              required
              maxLength={CHANNEL_NAME_MAX + 20}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'channel-name-error' : undefined}
              autoFocus
            />
            <FieldError id='channel-name-error' message={nameError} />
          </div>

          <div className='grid gap-2'>
            <Label htmlFor='channel-description'>{tf.description}</Label>
            <Textarea
              id='channel-description'
              value={description}
              onChange={event => setDescription(event.target.value)}
              maxLength={CHANNEL_DESCRIPTION_MAX + 50}
              rows={3}
              aria-invalid={Boolean(descriptionError)}
              aria-describedby={
                descriptionError ? 'channel-description-error channel-description-help' : 'channel-description-help'
              }
            />
            <div className='flex justify-between gap-2 text-xs text-muted-foreground'>
              <span id='channel-description-help'>{tf.descriptionHelp}</span>
              <span aria-hidden>
                {description.trim().length}/{CHANNEL_DESCRIPTION_MAX}
              </span>
            </div>
            <FieldError id='channel-description-error' message={descriptionError} />
          </div>

          {mode === 'create' && filters && (
            <div className='grid gap-2 rounded-md border bg-zinc-50 p-3 dark:bg-zinc-900'>
              <p className='text-sm font-medium'>{tf.filtersSaved}</p>
              <ChannelFilterSummary filters={toChannelFilters(filters)} searchTerm={filters.searchTerm ?? ''} />
              {typeof matchCount === 'number' && (
                <p className='text-sm text-text-secondary'>
                  {tf.matches(matchCount, matchCount.toLocaleString(locale))}
                </p>
              )}
              <p
                className={`flex items-start gap-1.5 text-xs ${hasPersonalFilters(filters) ? 'font-medium text-amber-800 dark:text-amber-300' : 'text-text-secondary'}`}
              >
                <Info className='mt-0.5 h-3.5 w-3.5 shrink-0' aria-hidden />
                {tf.personalNote}
              </p>
            </div>
          )}

          <FormAlert message={serverError} />

          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' disabled={isPending} onClick={onClose}>
              {t.cancel}
            </Button>
            <PrimaryButton type='submit' disabled={isPending} aria-busy={isPending}>
              {isPending ? t.saving : mode === 'create' ? tf.save : t.saveChanges}
            </PrimaryButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ChannelFormDialog
