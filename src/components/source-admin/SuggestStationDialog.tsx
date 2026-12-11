import type { FormEvent, ReactNode } from 'react'
import { useState } from 'react'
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
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useSuggestRadioStation } from '@/hooks/useSourceAdmin'
import { useLanguage } from '@/providers/language'
import type { SourceRecord } from '@/types/sourceAdmin'
import { getErrorMessage, translateSourceError } from '@/utils/errors'
import type { SuggestStationForm } from '@/utils/sourceAdmin'
import { REASON_MAX_LENGTH, validateSuggestStation } from '@/utils/sourceAdmin'
import FieldError from './FieldError'
import FormAlert from './FormAlert'
import LanguagePicker from './LanguagePicker'
import StateInput from './StateInput'
import PrimaryButton from './PrimaryButton'

const EMPTY_FORM: SuggestStationForm = {
  displayName: '',
  stationId: '',
  streamUrl: '',
  locationState: '',
  languages: [],
  homepageUrl: '',
  reason: ''
}

interface FieldProps {
  id: string
  label: string
  required?: boolean
  help?: string
  error?: string
  children: ReactNode
}

const describedBy = (id: string, help?: string, error?: string) =>
  [help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined

const Field = ({ id, label, required = false, help, error, children }: FieldProps) => (
  <div className='grid gap-1.5'>
    <Label htmlFor={id}>
      {label}
      {required && <span aria-hidden> *</span>}
    </Label>
    {children}
    {help && (
      <p id={`${id}-help`} className='text-xs text-muted-foreground'>
        {help}
      </p>
    )}
    <FieldError id={`${id}-error`} message={error} />
  </div>
)

interface SuggestStationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuggested?: (source: SourceRecord) => void
}

const SuggestStationDialog = ({ open, onOpenChange, onSuggested }: SuggestStationDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].sourceAdmin
  const s = t.suggest
  const [form, setForm] = useState<SuggestStationForm>(EMPTY_FORM)
  const [showErrors, setShowErrors] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const { mutate, isPending } = useSuggestRadioStation()

  const errors = showErrors ? validateSuggestStation(form) : {}
  const errorText = (field: keyof SuggestStationForm) => {
    const key = errors[field]
    return key ? t.errors[key] : undefined
  }
  const set = (updates: Partial<SuggestStationForm>) => setForm(current => ({ ...current, ...updates }))

  const onOpenChangeAndReset = (next: boolean) => {
    if (isPending) return
    if (!next) {
      setForm(EMPTY_FORM)
      setShowErrors(false)
      setServerError(null)
    }
    onOpenChange(next)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    setServerError(null)
    if (Object.keys(validateSuggestStation(form)).length > 0) return
    mutate(
      {
        displayName: form.displayName,
        reason: form.reason,
        stationId: form.stationId.trim().toUpperCase(),
        streamUrl: form.streamUrl,
        locationState: form.locationState,
        languages: form.languages,
        homepageUrl: form.homepageUrl
      },
      {
        onSuccess: source => {
          toast({ description: s.suggested(form.displayName.trim()), duration: 6000 })
          onOpenChangeAndReset(false)
          onSuggested?.(source)
        },
        onError: err => setServerError(translateSourceError(getErrorMessage(err, t.errors.generic), t.errors))
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChangeAndReset}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <form onSubmit={onSubmit} noValidate aria-busy={isPending} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{s.title}</DialogTitle>
            <DialogDescription>{s.intro}</DialogDescription>
          </DialogHeader>

          <Field id='suggest-name' label={s.nameLabel} required error={errorText('displayName')}>
            <Input
              id='suggest-name'
              value={form.displayName}
              onChange={event => set({ displayName: event.target.value })}
              required
              autoFocus
              aria-invalid={Boolean(errorText('displayName'))}
              aria-describedby={describedBy('suggest-name', undefined, errorText('displayName'))}
            />
          </Field>

          <Field id='suggest-station-id' label={s.stationIdLabel} help={s.stationIdHelp} error={errorText('stationId')}>
            <Input
              id='suggest-station-id'
              value={form.stationId}
              onChange={event => set({ stationId: event.target.value })}
              onBlur={() => set({ stationId: form.stationId.trim().toUpperCase() })}
              placeholder='KABA - 90.3 FM'
              aria-invalid={Boolean(errorText('stationId'))}
              aria-describedby={describedBy('suggest-station-id', s.stationIdHelp, errorText('stationId'))}
            />
          </Field>

          <Field id='suggest-stream' label={s.streamLabel} help={s.streamHelp} error={errorText('streamUrl')}>
            <Input
              id='suggest-stream'
              type='url'
              inputMode='url'
              value={form.streamUrl}
              onChange={event => set({ streamUrl: event.target.value })}
              placeholder='https://'
              aria-invalid={Boolean(errorText('streamUrl'))}
              aria-describedby={describedBy('suggest-stream', s.streamHelp, errorText('streamUrl'))}
            />
          </Field>

          <Field id='suggest-state' label={s.stateLabel} required error={errorText('locationState')}>
            <StateInput
              id='suggest-state'
              value={form.locationState}
              onChange={value => set({ locationState: value })}
              language={language}
              required
              invalid={Boolean(errorText('locationState'))}
              describedBy={describedBy('suggest-state', undefined, errorText('locationState'))}
            />
          </Field>

          <div className='grid gap-1.5'>
            <span className='text-sm font-medium leading-none' id='suggest-languages-label'>
              {s.languagesLabel}
              <span aria-hidden> *</span>
            </span>
            <LanguagePicker
              id='suggest-languages'
              label={s.languagesLabel}
              value={form.languages}
              onChange={languages => set({ languages })}
              language={language}
              describedBy={errorText('languages') ? 'suggest-languages-error' : undefined}
            />
            <FieldError id='suggest-languages-error' message={errorText('languages')} />
          </div>

          <Field id='suggest-website' label={s.websiteLabel} error={errorText('homepageUrl')}>
            <Input
              id='suggest-website'
              type='url'
              inputMode='url'
              value={form.homepageUrl}
              onChange={event => set({ homepageUrl: event.target.value })}
              placeholder='https://'
              aria-invalid={Boolean(errorText('homepageUrl'))}
              aria-describedby={describedBy('suggest-website', undefined, errorText('homepageUrl'))}
            />
          </Field>

          <Field id='suggest-reason' label={s.reasonLabel} required error={errorText('reason')}>
            <Textarea
              id='suggest-reason'
              value={form.reason}
              onChange={event => set({ reason: event.target.value })}
              required
              aria-invalid={Boolean(errorText('reason'))}
              aria-describedby={describedBy('suggest-reason', undefined, errorText('reason'))}
            />
            <span className='text-right text-xs text-muted-foreground' aria-hidden>
              {form.reason.trim().length}/{REASON_MAX_LENGTH}
            </span>
          </Field>

          <FormAlert message={serverError} />

          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' disabled={isPending} onClick={() => onOpenChangeAndReset(false)}>
              {s.cancel}
            </Button>
            <PrimaryButton type='submit' disabled={isPending} aria-busy={isPending}>
              {isPending ? t.change.saving : s.submit}
            </PrimaryButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default SuggestStationDialog
