import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormAlert from '@/components/source-admin/FormAlert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { CHANNELS_PATH } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useDeleteChannel, useRemoveChannelMember } from '@/hooks/useChannels'
import { useAuth } from '@/providers/auth'
import { useLanguage } from '@/providers/language'
import type { Channel } from '@/types/channel'
import { rememberChannelId } from '@/utils/channelNav'
import { translateChannelError } from '@/utils/errors'

interface ChannelDeleteDialogProps {
  channel: Channel
  /** Delete (owner) or leave (member). */
  mode: 'delete' | 'leave'
  onClose: () => void
}

/** Confirm before deleting or leaving a channel. Cancel has the initial focus. */
const ChannelDeleteDialog = ({ channel, mode, onClose }: ChannelDeleteDialogProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const { user } = useAuth()
  const navigate = useNavigate()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const deletion = useDeleteChannel()
  const leaving = useRemoveChannelMember()
  const isPending = deletion.isPending || leaving.isPending

  const done = (message: string) => {
    toast({ description: message, duration: 5000 })
    rememberChannelId(null)
    onClose()
    navigate(CHANNELS_PATH)
  }
  const onError = (err: unknown) => setServerError(translateChannelError(err, t.errors))

  const onConfirm = () => {
    setServerError(null)
    if (mode === 'delete') {
      deletion.mutate(channel.id, { onSuccess: () => done(t.toast.deleted), onError })
    } else if (user) {
      leaving.mutate({ id: channel.id, userId: user.id }, { onSuccess: () => done(t.toast.left), onError })
    }
  }

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent
        className='sm:max-w-md'
        onOpenAutoFocus={event => {
          event.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <div className='grid gap-4' aria-busy={isPending}>
          <DialogHeader>
            <DialogTitle>{mode === 'delete' ? t.delete.title(channel.name) : t.leave.title(channel.name)}</DialogTitle>
            <DialogDescription>{mode === 'delete' ? t.delete.body : t.leave.body}</DialogDescription>
          </DialogHeader>
          <FormAlert message={serverError} />
          <DialogFooter className='gap-2'>
            <Button ref={cancelRef} type='button' variant='outline' disabled={isPending} onClick={onClose}>
              {t.cancel}
            </Button>
            <Button type='button' variant='destructive' disabled={isPending} aria-busy={isPending} onClick={onConfirm}>
              {isPending ? t.saving : mode === 'delete' ? t.delete.confirm : t.leave.confirm}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ChannelDeleteDialog
