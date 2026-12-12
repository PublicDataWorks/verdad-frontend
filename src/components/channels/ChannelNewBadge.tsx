import { translations } from '@/constants/translations'
import { useChannelNewCount } from '@/hooks/useChannels'
import { useChannelRpcFilter } from '@/hooks/useChannelRpcFilter'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import type { ChannelSummary } from '@/types/channel'

interface ChannelNewBadgeProps {
  channel: ChannelSummary
  /** False past the first 12 channels: no request, no badge. */
  enabled: boolean
  className?: string
}

/**
 * "3 new" / "20+ new" since my last visit, or a dot with "Not opened yet" for a channel I never opened. Shows
 * nothing while loading, on error, or when nothing is new.
 */
const ChannelNewBadge = ({ channel, enabled, className }: ChannelNewBadgeProps) => {
  const { language } = useLanguage()
  const t = translations[language].channels
  const { filter, isReady } = useChannelRpcFilter(channel.filters, language)
  const { data } = useChannelNewCount(channel, filter, language, enabled && isReady)

  if (!channel.last_seen_at) {
    return (
      <span className={cn('inline-flex items-center', className)} title={t.notOpened}>
        <span aria-hidden className='h-2 w-2 rounded-full bg-blue-600' />
        <span className='sr-only'>{t.notOpened}</span>
      </span>
    )
  }
  if (!data || data.count === 0) return null
  return (
    <span
      className={cn(
        'whitespace-nowrap rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white',
        className
      )}
    >
      {data.capped ? t.newCountMax : t.newCount(data.count)}
    </span>
  )
}

export default ChannelNewBadge
