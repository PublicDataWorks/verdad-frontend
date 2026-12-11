import { NavLink } from 'react-router-dom'
import { Globe } from 'lucide-react'
import { channelPath } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import type { ChannelSummary } from '@/types/channel'
import ChannelNewBadge from './ChannelNewBadge'

interface ChannelListItemProps {
  channel: ChannelSummary
  badgeEnabled: boolean
  onNavigate?: () => void
}

/** One row of the channel list: name, globe when published, and the new badge. */
const ChannelListItem = ({ channel, badgeEnabled, onNavigate }: ChannelListItemProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  return (
    <li>
      <NavLink
        to={channelPath(channel.id)}
        onClick={onNavigate}
        title={channel.name}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
            isActive
              ? 'bg-blue-50 font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-100'
              : 'text-text-primary hover:bg-zinc-100 dark:hover:bg-zinc-800'
          )
        }
      >
        <span className='min-w-0 flex-1 truncate'>{channel.name}</span>
        {channel.is_published && (
          <Globe
            className='h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400'
            aria-label={t.visibility.published}
            role='img'
          />
        )}
        <ChannelNewBadge channel={channel} enabled={badgeEnabled} />
      </NavLink>
    </li>
  )
}

export default ChannelListItem
