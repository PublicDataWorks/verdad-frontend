import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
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
import { CHANNELS_PATH } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useSetChannelPublished } from '@/hooks/useChannels'
import { useLanguage } from '@/providers/language'
import type { Channel } from '@/types/channel'
import { rememberChannelId } from '@/utils/channelNav'
import { translateChannelError } from '@/utils/errors'

/** Publish (list for every admin) or unpublish. Unpublish is a one-line confirm. */
const ChannelPublishDialog = ({ channel, onClose }: { channel: Channel; onClose: () => void }) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const tp = t.publish
  const publishing = !channel.is_published
  const [serverError, setServerError] = useState<string | null>(null)
  const navigate = useNavigate()
  const { mutate, isPending } = useSetChannelPublished()

  const onConfirm = () => {
    setServerError(null)
    mutate(
      { id: channel.id, published: publishing },
      {
        onSuccess: updated => {
          toast({ description: publishing ? t.toast.published : t.toast.unpublished, duration: 5000 })
          onClose()
          if (updated.my_role === null) {
            rememberChannelId(null)
            navigate(CHANNELS_PATH)
          }
        },
        onError: err => setServerError(translateChannelError(err, t.errors))
      }
    )
  }

  return (
    <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <div className='grid gap-4' aria-busy={isPending}>
          <DialogHeader>
            <DialogTitle>{publishing ? tp.title(channel.name) : tp.unpublishTitle(channel.name)}</DialogTitle>
            <DialogDescription>
              {publishing ? tp.body : channel.my_role === 'owner' ? tp.unpublishBody : tp.unpublishBodyModerator}
            </DialogDescription>
          </DialogHeader>
          {publishing && (
            <p className='flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'>
              <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
              {tp.warning}
            </p>
          )}
          <FormAlert message={serverError} />
          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' disabled={isPending} onClick={onClose}>
              {t.cancel}
            </Button>
            <PrimaryButton type='button' disabled={isPending} aria-busy={isPending} onClick={onConfirm}>
              {isPending ? t.saving : publishing ? t.actions.publish : t.actions.unpublish}
            </PrimaryButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ChannelPublishDialog
