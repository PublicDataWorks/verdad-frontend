import { Link } from 'react-router-dom'
import { Rss } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { channelPath } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { NEW_BADGE_LIMIT, useChannels } from '@/hooks/useChannels'
import { useLanguage } from '@/providers/language'
import type { ChannelSummary } from '@/types/channel'
import { lastFiltersUrl } from '@/utils/channelNav'
import type { ChannelGroups } from '@/utils/channelFilters'
import { groupChannels } from '@/utils/channelFilters'
import ChannelNewBadge from './ChannelNewBadge'
import ChannelVisibilityBadge from './ChannelVisibilityBadge'
import PrimaryButton from '@/components/source-admin/PrimaryButton'

const GROUP_ORDER: (keyof ChannelGroups<ChannelSummary>)[] = ['mine', 'shared', 'published']

/** `/channels` main area: the same groups as the sidebar, as cards. Also the mobile entry point. */
const ChannelsIndex = () => {
  const { language } = useLanguage()
  const t = translations[language]
  const tc = t.channels
  const { data, isLoading, isError, refetch } = useChannels()
  const channels = data ?? []
  const groups = groupChannels(channels)
  const badgeIds = new Set(channels.slice(0, NEW_BADGE_LIMIT).map(channel => channel.id))

  if (isLoading) {
    return (
      <div className='grid gap-3' aria-busy='true'>
        {[0, 1, 2, 3].map(index => (
          <Skeleton key={index} className='h-20 w-full' />
        ))}
      </div>
    )
  }
  if (isError) {
    return (
      <div role='alert' className='grid justify-items-center gap-3 p-6 text-center'>
        <p className='text-destructive'>{tc.list.error}</p>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          {t.retry}
        </Button>
      </div>
    )
  }
  if (channels.length === 0) {
    return (
      <div className='mx-auto grid max-w-md justify-items-center gap-4 rounded-lg border bg-background-gray-lightest p-8 text-center'>
        <Rss className='h-8 w-8 text-blue-600' aria-hidden />
        <h1 className='text-xl font-semibold'>{tc.title}</h1>
        <p className='text-sm text-muted-foreground'>{tc.list.empty}</p>
        <PrimaryButton asChild>
          <Link to={lastFiltersUrl()} className='no-underline'>
            {tc.list.emptyAction}
          </Link>
        </PrimaryButton>
      </div>
    )
  }

  return (
    <div className='grid gap-6 pb-8'>
      <div>
        <h1 className='text-2xl font-semibold'>{tc.title}</h1>
        <p className='text-sm text-muted-foreground'>{tc.pick}</p>
      </div>
      {GROUP_ORDER.filter(key => groups[key].length > 0).map(key => (
        <section key={key} aria-labelledby={`channel-index-${key}`} className='grid gap-2'>
          <h2 id={`channel-index-${key}`} className='text-xs font-semibold uppercase tracking-wide text-text-secondary'>
            {tc.groups[key]}
          </h2>
          <ul className='grid gap-3 lg:grid-cols-2'>
            {groups[key].map(channel => (
              <li key={channel.id}>
                <Link
                  to={channelPath(channel.id)}
                  className='grid h-full gap-2 rounded-lg border-2 border-transparent bg-background-gray-lightest p-4 text-text-primary no-underline transition-colors hover:border-blue-600 focus-visible:border-blue-600 focus-visible:outline-none'
                >
                  <span className='flex items-start justify-between gap-2'>
                    <span className='min-w-0 truncate text-base font-medium' title={channel.name}>
                      {channel.name}
                    </span>
                    <ChannelNewBadge channel={channel} enabled={badgeIds.has(channel.id)} />
                  </span>
                  {channel.description && (
                    <span className='line-clamp-2 text-sm text-muted-foreground'>{channel.description}</span>
                  )}
                  <span>
                    <ChannelVisibilityBadge channel={channel} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default ChannelsIndex
