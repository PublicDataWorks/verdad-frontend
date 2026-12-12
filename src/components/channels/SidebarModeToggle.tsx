import { Link, useLocation } from 'react-router-dom'
import { Filter, Rss } from 'lucide-react'
import { CHANNELS_PATH, channelPath } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { useIsAdmin } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import { lastChannelId, lastFiltersUrl } from '@/utils/channelNav'

const linkClasses = (active: boolean) =>
  cn(
    'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
    active
      ? 'bg-background-gray-lightest text-text-primary shadow-sm dark:bg-zinc-700'
      : 'text-text-secondary hover:text-text-primary'
  )

/**
 * Filters | Channels, the first row of both sidebars. Navigation (two links), not state: the route is the mode.
 * Renders nothing for non-admins and while roles load (channels are admin-only in v1).
 */
const SidebarModeToggle = () => {
  const { data: isAdmin } = useIsAdmin()
  const { pathname } = useLocation()
  const { language } = useLanguage()
  const t = translations[language].channels

  if (isAdmin !== true) return null

  const inChannels = pathname.startsWith(CHANNELS_PATH)
  const channelId = lastChannelId()

  return (
    <nav aria-label={t.modeLabel} className='mb-4 flex gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-800'>
      <Link to={lastFiltersUrl()} aria-current={inChannels ? undefined : 'page'} className={linkClasses(!inChannels)}>
        <Filter className='h-4 w-4' aria-hidden />
        {t.modeFilters}
      </Link>
      <Link
        to={channelId ? channelPath(channelId) : CHANNELS_PATH}
        aria-current={inChannels ? 'page' : undefined}
        className={linkClasses(inChannels)}
      >
        <Rss className='h-4 w-4' aria-hidden />
        {t.modeChannels}
      </Link>
    </nav>
  )
}

export default SidebarModeToggle
