import type { FormEvent } from 'react'
import { useState } from 'react'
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
import { translations } from '@/constants/translations'
import { useAddChannelMember, useRemoveChannelMember } from '@/hooks/useChannels'
import { useUsers } from '@/hooks/useUsers'
import { useLanguage } from '@/providers/language'
import type { Channel, ChannelMember } from '@/types/channel'
import { translateChannelError } from '@/utils/errors'

interface ChannelShareDialogProps {
  channel: Channel
  onClose: () => void
}

/** Members of a channel. The owner adds people by the email of an existing account and removes them. */
const ChannelShareDialog = ({ channel, onClose }: ChannelShareDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const ts = t.share
  const isOwner = channel.my_role === 'owner'
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [serverError, setServerError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const add = useAddChannelMember()
  const remove = useRemoveChannelMember()
  const { data: users } = useUsers({ enabled: isOwner })
  const isPending = add.isPending || remove.isPending

  // Suggestions: accounts not already in the channel. Free text is accepted too; the RPC checks it.
  const taken = new Set([channel.owner.id, ...channel.members.map(member => member.id)])
  const suggestions = (users ?? []).filter(user => !taken.has(user.id))

  const onAdd = (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    const trimmed = email.trim()
    if (!trimmed) {
      setEmailError(t.errors.emailRequired)
      return
    }
    setEmailError(undefined)
    add.mutate(
      { id: channel.id, email: trimmed },
      {
        onSuccess: updated => {
          const added = updated.members.find(member => member.email.toLowerCase() === trimmed.toLowerCase())
          setAnnouncement(t.toast.memberAdded(added?.name ?? trimmed))
          setEmail('')
        },
        onError: err => setServerError(translateChannelError(err, t.errors))
      }
    )
  }

  const onRemove = (member: ChannelMember) => {
    setServerError(null)
    remove.mutate(
      { id: channel.id, userId: member.id },
      {
        onSuccess: () => setAnnouncement(t.toast.memberRemoved(member.name)),
        onError: err => setServerError(translateChannelError(err, t.errors))
      }
    )
  }

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <div className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{ts.title(channel.name)}</DialogTitle>
            <DialogDescription>{ts.description}</DialogDescription>
          </DialogHeader>

          {isOwner && (
            <form onSubmit={onAdd} noValidate aria-busy={add.isPending} className='grid gap-2'>
              <Label htmlFor='channel-share-email'>{ts.email}</Label>
              <div className='flex gap-2'>
                <Input
                  id='channel-share-email'
                  type='email'
                  list='channel-share-suggestions'
                  autoComplete='off'
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder='name@newsroom.org'
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'channel-share-email-error channel-share-help' : 'channel-share-help'}
                  autoFocus
                />
                <PrimaryButton type='submit' disabled={add.isPending} aria-busy={add.isPending}>
                  {ts.add}
                </PrimaryButton>
              </div>
              <datalist id='channel-share-suggestions'>
                {suggestions.map(user => (
                  <option key={user.id} value={user.email}>
                    {user.raw_user_meta_data.name}
                  </option>
                ))}
              </datalist>
              <p id='channel-share-help' className='text-xs text-text-secondary'>
                {ts.needsAccount}
              </p>
              <FieldError id='channel-share-email-error' message={emailError} />
            </form>
          )}

          <FormAlert message={serverError} />

          <div className='grid gap-1'>
            <h3 className='text-sm font-medium'>{ts.membersLabel}</h3>
            <ul className='divide-y rounded-md border text-sm'>
              <li className='flex items-center justify-between gap-2 px-3 py-2'>
                <span className='min-w-0'>
                  <span className='block truncate font-medium'>{isOwner ? ts.you : channel.owner.name}</span>
                  <span className='block truncate text-xs text-text-secondary'>{channel.owner.email}</span>
                </span>
                <span className='text-xs text-text-secondary'>{ts.owner}</span>
              </li>
              {channel.members.map(member => (
                <li key={member.id} className='flex items-center justify-between gap-2 px-3 py-2'>
                  <span className='min-w-0'>
                    <span className='block truncate font-medium'>{member.name}</span>
                    <span className='block truncate text-xs text-text-secondary'>{member.email}</span>
                    {!member.can_open && (
                      <span className='block text-xs text-amber-800 dark:text-amber-300' title={ts.noAccessHelp}>
                        {ts.noAccessYet} · {ts.noAccessHelp}
                      </span>
                    )}
                  </span>
                  {isOwner && (
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      disabled={isPending}
                      onClick={() => onRemove(member)}
                      aria-label={ts.remove(member.name)}
                    >
                      {ts.removeShort}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {channel.members.length === 0 && <p className='text-xs text-text-secondary'>{ts.empty}</p>}
          </div>

          <p className='flex items-start gap-1.5 text-xs text-text-secondary'>
            <Info className='mt-0.5 h-3.5 w-3.5 shrink-0' aria-hidden />
            {ts.privacyNote}
          </p>

          <p aria-live='polite' className='sr-only'>
            {announcement}
          </p>

          <DialogFooter>
            <Button type='button' variant='outline' onClick={onClose} disabled={isPending}>
              {t.done}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ChannelShareDialog
