import { useNavigate } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import FormAlert from '@/components/source-admin/FormAlert'
import PrimaryButton from '@/components/source-admin/PrimaryButton'
import { Button } from '@/components/ui/button'
import { channelPath } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { useUpdateChannel } from '@/hooks/useChannels'
import type { SnippetFilters } from '@/hooks/useSnippetFilters'
import { useLanguage } from '@/providers/language'
import type { Channel, ChannelOrderBy } from '@/types/channel'
import { CHANNEL_ORDERS } from '@/types/channel'
import { toChannelFilters } from '@/utils/channelFilters'
import { translateChannelError } from '@/utils/errors'
import { useState } from 'react'

interface ChannelEditBannerProps {
  channel: Channel
  filters: SnippetFilters
}

const asOrderBy = (value: string | undefined): ChannelOrderBy =>
  CHANNEL_ORDERS.find(order => order === value) ?? 'latest'

/**
 * Shown in the filters sidebar while `?channel=<id>` is set and I own that channel. Save writes the current URL
 * filters, search term and order back to the channel; Cancel returns to it unchanged.
 */
const ChannelEditBanner = ({ channel, filters }: ChannelEditBannerProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const navigate = useNavigate()
  const { mutate, isPending } = useUpdateChannel()
  const [serverError, setServerError] = useState<string | null>(null)

  const onSave = () => {
    setServerError(null)
    mutate(
      {
        id: channel.id,
        input: {
          name: channel.name,
          description: channel.description,
          filters: toChannelFilters(filters),
          searchTerm: filters.searchTerm ?? '',
          orderBy: asOrderBy(filters.order_by)
        }
      },
      {
        onSuccess: () => {
          toast({ description: t.toast.updated, duration: 5000 })
          navigate(channelPath(channel.id))
        },
        onError: err => setServerError(translateChannelError(err, t.errors))
      }
    )
  }

  return (
    <section
      aria-labelledby='channel-edit-banner-title'
      className='mb-2 grid gap-2 rounded-lg border border-blue-300 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950'
    >
      <p id='channel-edit-banner-title' className='flex items-start gap-2 text-sm text-blue-950 dark:text-blue-100'>
        <SlidersHorizontal className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
        <span className='min-w-0'>
          {t.editingLabel} <span className='break-words font-semibold'>&ldquo;{channel.name}&rdquo;</span>
        </span>
      </p>
      <FormAlert message={serverError} />
      <div className='flex gap-2'>
        <PrimaryButton type='button' size='sm' disabled={isPending} aria-busy={isPending} onClick={onSave}>
          {isPending ? t.saving : t.saveChanges}
        </PrimaryButton>
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={isPending}
          onClick={() => navigate(channelPath(channel.id))}
        >
          {t.cancel}
        </Button>
      </div>
    </section>
  )
}

export default ChannelEditBanner
