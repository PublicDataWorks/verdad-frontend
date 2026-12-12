import { useNavigate } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { isMobile } from 'react-device-detect'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { translations } from '@/constants/translations'
import { toast } from '@/hooks/use-toast'
import { NEW_BADGE_LIMIT, useChannels } from '@/hooks/useChannels'
import { useLanguage } from '@/providers/language'
import { useSidebar } from '@/providers/sidebar'
import type { ChannelSummary } from '@/types/channel'
import { lastFiltersUrl } from '@/utils/channelNav'
import type { ChannelGroups } from '@/utils/channelFilters'
import { groupChannels } from '@/utils/channelFilters'
import ChannelListItem from './ChannelListItem'
import SidebarModeToggle from './SidebarModeToggle'

const GROUP_ORDER: (keyof ChannelGroups<ChannelSummary>)[] = ['mine', 'shared', 'published']

/** Channels mode sidebar: the mode toggle, "+ New", and the channels grouped by my role. */
const ChannelsSidebar = () => {
  const { setShowSidebar } = useSidebar()
  const { language } = useLanguage()
  const t = translations[language]
  const tc = t.channels
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useChannels()
  const channels = data ?? []
  const groups = groupChannels(channels)
  // The first 12 channels in list order get a badge; each costs one cheap feed call.
  const badgeIds = new Set(channels.slice(0, NEW_BADGE_LIMIT).map(channel => channel.id))

  const closeOnMobile = () => {
    if (isMobile) setShowSidebar(false)
  }

  const onNew = () => {
    toast({ description: tc.newHint, duration: 6000 })
    closeOnMobile()
    navigate(lastFiltersUrl())
  }

  let body = null
  if (isLoading) {
    body = (
      <div className='grid gap-2' aria-busy='true'>
        {[0, 1, 2, 3].map(index => (
          <Skeleton key={index} className='h-7 w-full' />
        ))}
      </div>
    )
  } else if (isError) {
    body = (
      <div role='alert' className='grid gap-2 text-sm'>
        <p className='text-destructive'>{tc.list.error}</p>
        <Button type='button' variant='outline' size='sm' className='w-fit' onClick={() => void refetch()}>
          {t.retry}
        </Button>
      </div>
    )
  } else if (channels.length === 0) {
    body = <p className='text-sm text-muted-foreground'>{tc.list.empty}</p>
  } else {
    body = (
      <nav aria-label={tc.title} className='grid gap-4'>
        {GROUP_ORDER.filter(key => groups[key].length > 0).map(key => (
          <section key={key} aria-labelledby={`channel-group-${key}`}>
            <h3
              id={`channel-group-${key}`}
              className='mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-text-secondary'
            >
              {tc.groups[key]}
            </h3>
            <ul className='grid gap-0.5'>
              {groups[key].map(channel => (
                <ChannelListItem
                  key={channel.id}
                  channel={channel}
                  badgeEnabled={badgeIds.has(channel.id)}
                  onNavigate={closeOnMobile}
                />
              ))}
            </ul>
          </section>
        ))}
      </nav>
    )
  }

  return (
    <div className='hide-scrollbar fixed inset-0 z-50 h-[100svh] overflow-y-auto bg-background-gray-lightest md:relative md:inset-auto md:h-full md:w-80 md:shrink-0'>
      <div className='p-6'>
        <SidebarModeToggle />
        <div className='mb-4 flex h-[24px] items-center justify-between'>
          <h2 className='text-sm font-medium text-text-primary'>{tc.title}</h2>
          <div className='flex items-center gap-1'>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              onClick={onNew}
              aria-label={tc.newChannelLabel}
              className='h-7 gap-1 px-2 font-normal text-text-blue'
            >
              <Plus className='h-4 w-4' aria-hidden />
              {tc.new}
            </Button>
            <Button
              type='button'
              variant='ghost'
              onClick={() => setShowSidebar(false)}
              className='md:hidden'
              aria-label={t.closeSidebar}
            >
              <X className='h-6 w-6' />
            </Button>
          </div>
        </div>
        {body}
      </div>
    </div>
  )
}

export default ChannelsSidebar
