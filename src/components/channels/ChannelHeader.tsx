import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Globe,
  Mail,
  MoreHorizontal,
  Pencil,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  LogOut
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { SEARCH_PATH } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { useFilters } from '@/hooks/useFilterOptions'
import { useLanguage } from '@/providers/language'
import type { Channel } from '@/types/channel'
import { channelToSearchParams, findFilterDrift } from '@/utils/channelFilters'
import ChannelFilterSummary from './ChannelFilterSummary'
import ChannelVisibilityBadge from './ChannelVisibilityBadge'

export type ChannelDialog = 'rename' | 'share' | 'publish' | 'delete' | 'leave' | 'digest'

interface ChannelHeaderProps {
  channel: Channel
  isAdmin: boolean
  onOpenDialog: (dialog: ChannelDialog) => void
}

/** Name, visibility, description, filter chips, the actions my role allows, and the filter drift notice. */
const ChannelHeader = ({ channel, isAdmin, onOpenDialog }: ChannelHeaderProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const { data: options } = useFilters(language)
  const isOwner = channel.my_role === 'owner'
  const isMember = channel.my_role === 'member'
  // Unpublish is moderation: the owner, or any admin on a published channel.
  const canUnpublish = channel.is_published && (isOwner || isAdmin)
  const drift = findFilterDrift(channel, options?.sources)
  const editUrl = `${SEARCH_PATH}?${channelToSearchParams(channel).toString()}`

  return (
    <header className='grid gap-3 rounded-lg bg-background-gray-lightest p-6'>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
        <h1 className='min-w-0 break-words text-2xl font-semibold'>{channel.name}</h1>
        <ChannelVisibilityBadge channel={channel} />
        {!isOwner && <span className='text-sm text-text-secondary'>{t.by(channel.owner.name)}</span>}
      </div>
      {channel.description && <p className='text-sm text-text-secondary'>{channel.description}</p>}
      <ChannelFilterSummary
        filters={channel.filters}
        searchTerm={channel.search_term}
        labelNames={channel.label_names}
        missingLabelCount={channel.missing_label_count}
      />
      <div className='flex flex-wrap items-center gap-2'>
        {isOwner && (
          <>
            <Button asChild variant='outline' size='sm'>
              <Link to={editUrl} className='no-underline'>
                <SlidersHorizontal className='mr-1.5 h-4 w-4' aria-hidden />
                {t.actions.editFilters}
              </Link>
            </Button>
            <Button type='button' variant='outline' size='sm' onClick={() => onOpenDialog('share')}>
              <UserPlus className='mr-1.5 h-4 w-4' aria-hidden />
              {t.actions.share}
            </Button>
          </>
        )}
        {(isOwner || canUnpublish) && (
          <Button type='button' variant='outline' size='sm' onClick={() => onOpenDialog('publish')}>
            <Globe className='mr-1.5 h-4 w-4' aria-hidden />
            {channel.is_published ? t.actions.unpublish : t.actions.publish}
          </Button>
        )}
        <Button type='button' variant='outline' size='sm' onClick={() => onOpenDialog('digest')}>
          <Mail className='mr-1.5 h-4 w-4' aria-hidden />
          {t.actions.digest}
        </Button>
        {(isOwner || isMember) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type='button' variant='ghost' size='sm' aria-label={t.actions.more(channel.name)}>
                <MoreHorizontal className='h-4 w-4' aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='start'>
              {isOwner ? (
                <>
                  <DropdownMenuItem onSelect={() => onOpenDialog('rename')}>
                    <Pencil className='mr-2 h-4 w-4' aria-hidden />
                    {t.actions.rename}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => onOpenDialog('delete')}
                    className='text-red-700 focus:text-red-700 dark:text-red-400'
                  >
                    <Trash2 className='mr-2 h-4 w-4' aria-hidden />
                    {t.actions.delete}
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onSelect={() => onOpenDialog('leave')}>
                  <LogOut className='mr-2 h-4 w-4' aria-hidden />
                  {t.actions.leave}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {drift > 0 && (
        <div
          role='status'
          className='flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'
        >
          <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
          <span>
            {t.drift(drift)}
            {isOwner && (
              <>
                {' '}
                <Link to={editUrl} className='font-medium underline'>
                  {t.actions.editFilters}
                </Link>
              </>
            )}
          </span>
        </div>
      )}
    </header>
  )
}

export default ChannelHeader
