import { useState } from 'react'
import { PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { translations } from '@/constants/translations'
import { useIsAdmin } from '@/hooks/usePermission'
import type { SnippetFilters } from '@/hooks/useSnippetFilters'
import { useLanguage } from '@/providers/language'
import { canSaveAsChannel } from '@/utils/channelFilters'
import ChannelFormDialog from './ChannelFormDialog'

interface SaveChannelButtonProps {
  filters: SnippetFilters
  /** The sidebar's current count, shown in the dialog. */
  matchCount?: number
}

/** "Save as channel" in the filters sidebar. Admin-only in v1; disabled until a savable filter is set. */
const SaveChannelButton = ({ filters, matchCount }: SaveChannelButtonProps) => {
  const { data: isAdmin } = useIsAdmin()
  const { language } = useLanguage()
  const t = translations[language].channels
  const [open, setOpen] = useState(false)

  if (isAdmin !== true) return null
  const enabled = canSaveAsChannel(filters)

  const button = (
    <Button
      type='button'
      variant='outline'
      size='sm'
      className='w-full justify-start gap-2 border-dashed'
      disabled={!enabled}
      aria-describedby={enabled ? undefined : 'save-channel-disabled'}
      onClick={() => setOpen(true)}
    >
      <PlusCircle className='h-4 w-4' aria-hidden />
      {t.saveAs}
    </Button>
  )

  return (
    <div className='mb-2'>
      {enabled ? (
        button
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* A disabled button gets no pointer events, so the tooltip hangs on a wrapper. */}
            <span className='block'>{button}</span>
          </TooltipTrigger>
          <TooltipContent>{t.saveAsDisabled}</TooltipContent>
        </Tooltip>
      )}
      {!enabled && (
        <span id='save-channel-disabled' className='sr-only'>
          {t.saveAsDisabled}
        </span>
      )}
      {open && (
        <ChannelFormDialog mode='create' filters={filters} matchCount={matchCount} onClose={() => setOpen(false)} />
      )}
    </div>
  )
}

export default SaveChannelButton
