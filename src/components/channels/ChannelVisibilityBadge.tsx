import { Globe, Lock, Users } from 'lucide-react'
import { translations } from '@/constants/translations'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import type { ChannelSummary } from '@/types/channel'

/** Icon and word, never colour alone: Published, Shared · N members, or Private. */
const ChannelVisibilityBadge = ({
  channel,
  className
}: {
  channel: Pick<ChannelSummary, 'is_published' | 'member_count'>
  className?: string
}) => {
  const { language } = useLanguage()
  const t = translations[language].channels.visibility
  const [Icon, text, tone] = channel.is_published
    ? [
        Globe,
        t.published,
        'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
      ]
    : channel.member_count > 0
      ? [
          Users,
          t.shared(channel.member_count),
          'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300'
        ]
      : [
          Lock,
          t.private,
          'border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
        ]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        tone,
        className
      )}
    >
      <Icon className='h-3.5 w-3.5' aria-hidden />
      {text}
    </span>
  )
}

export default ChannelVisibilityBadge
