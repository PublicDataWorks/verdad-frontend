import type { FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useSetSourceStatus } from '@/hooks/useSourceAdmin'
import { useLanguage } from '@/providers/language'
import type { SourceStatsRow } from '@/types/sourceAdmin'
import { getErrorMessage, translateSourceError } from '@/utils/errors'
import type { StatusAction } from '@/utils/sourceAdmin'
import { REASON_MAX_LENGTH, STATUS_FOR_ACTION, validateReason } from '@/utils/sourceAdmin'
import FieldError from './FieldError'
import FormAlert from './FormAlert'
import PrimaryButton from './PrimaryButton'

export interface StatusTarget {
  row: SourceStatsRow
  action: StatusAction
}

interface SourceStatusDialogProps {
  target: StatusTarget | null
  onClose: () => void
}

/** Pause, resume or remove a source, with a reason. Remove asks once more before it saves. */
const SourceStatusDialog = ({ target, onClose }: SourceStatusDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].sourceAdmin
  const c = t.change
  const [reason, setReason] = useState('')
  const [step, setStep] = useState<'reason' | 'confirm'>('reason')
  const [showErrors, setShowErrors] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const goBackRef = useRef<HTMLButtonElement>(null)
  const { mutate, isPending } = useSetSourceStatus()

  useEffect(() => {
    setReason('')
    setStep('reason')
    setShowErrors(false)
    setServerError(null)
  }, [target])

  useEffect(() => {
    if (step === 'confirm') goBackRef.current?.focus()
  }, [step])

  if (!target) return null
  const { row, action } = target
  const name = row.source.display_name
  const isFeed = row.source.type !== 'radio'
  const reasonError = validateReason(reason)
  const visibleError = showErrors && reasonError ? t.errors[reasonError] : undefined

  const title =
    action === 'pause' ? c.pauseTitle(name) : action === 'resume' ? c.resumeTitle(name) : c.removeTitle(name)
  const body =
    action === 'pause'
      ? isFeed
        ? c.pauseBodyFeed
        : c.pauseBodyRadio
      : action === 'resume'
        ? c.resumeBody
        : c.removeBody

  const save = () => {
    setServerError(null)
    mutate(
      { sourceId: row.source.id, status: STATUS_FOR_ACTION[action], reason },
      {
        onSuccess: () => {
          const message = action === 'pause' ? c.paused(name) : action === 'resume' ? c.resumed(name) : c.removed(name)
          toast({ description: message, duration: 5000 })
          onClose()
        },
        onError: err => {
          setServerError(translateSourceError(getErrorMessage(err, t.errors.generic), t.errors))
        }
      }
    )
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    if (reasonError) return
    if (action === 'remove' && step === 'reason') {
      setStep('confirm')
      return
    }
    save()
  }

  const confirmLabel = action === 'pause' ? c.confirmPause : action === 'resume' ? c.confirmResume : c.continue

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <form onSubmit={onSubmit} noValidate aria-busy={isPending} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{step === 'confirm' ? c.removeConfirm(name) : body}</DialogDescription>
          </DialogHeader>

          {step === 'reason' ? (
            <div className='grid gap-2'>
              <Label htmlFor='status-reason'>
                {c.reasonLabel} <span aria-hidden>*</span>
              </Label>
              <Textarea
                id='status-reason'
                value={reason}
                onChange={event => setReason(event.target.value)}
                required
                maxLength={REASON_MAX_LENGTH + 50}
                aria-invalid={Boolean(visibleError)}
                aria-describedby={visibleError ? 'status-reason-error status-reason-help' : 'status-reason-help'}
                autoFocus
              />
              <div className='flex justify-between gap-2 text-xs text-muted-foreground'>
                <span id='status-reason-help'>{c.reasonHelp}</span>
                <span aria-hidden>
                  {reason.trim().length}/{REASON_MAX_LENGTH}
                </span>
              </div>
              <FieldError id='status-reason-error' message={visibleError} />
            </div>
          ) : (
            <div className='flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300'>
              <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
              <div className='grid gap-1'>
                <p>{c.clipsStay}</p>
                <p className='break-words'>{c.reasonQuoted(reason.trim())}</p>
              </div>
            </div>
          )}

          <FormAlert message={serverError} />

          <DialogFooter className='gap-2'>
            {step === 'confirm' ? (
              <>
                <Button
                  ref={goBackRef}
                  type='button'
                  variant='outline'
                  disabled={isPending}
                  onClick={() => setStep('reason')}
                >
                  {c.goBack}
                </Button>
                <Button type='submit' variant='destructive' disabled={isPending} aria-busy={isPending}>
                  {isPending ? c.saving : c.confirmRemove}
                </Button>
              </>
            ) : (
              <>
                <Button type='button' variant='outline' disabled={isPending} onClick={onClose}>
                  {c.cancel}
                </Button>
                <PrimaryButton type='submit' disabled={isPending} aria-busy={isPending}>
                  {isPending ? c.saving : confirmLabel}
                </PrimaryButton>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default SourceStatusDialog
