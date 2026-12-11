import { Podcast, Radio, Youtube } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { translations } from '@/constants/translations'
import { cn } from '@/lib/utils'
import type { Language } from '@/providers/language'
import type { SourceType } from '@/types/source'

export const SOURCE_TYPE_ICONS: Record<SourceType, LucideIcon> = {
  radio: Radio,
  youtube: Youtube,
  podcast: Podcast
}

// Kept in this .tsx file so Tailwind sees the class names.
const FEED_BADGE_CLASSES: Record<Exclude<SourceType, 'radio'>, string> = {
  youtube: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
  podcast:
    'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-900 dark:bg-purple-950 dark:text-purple-300'
}

interface SourceTypeIconProps {
  type: SourceType
  className?: string
}

/** The icon of a source type, with no text. Decorative: put a label next to it. */
export function SourceTypeIcon({ type, className }: SourceTypeIconProps) {
  const Icon = SOURCE_TYPE_ICONS[type]
  return <Icon aria-hidden className={cn('h-3.5 w-3.5', className)} />
}

interface SourceBadgeProps {
  type: SourceType
  language: Language
  className?: string
}

/** YouTube and podcast get a coloured badge with a label; radio gets a small muted icon only. */
export function SourceBadge({ type, language, className }: SourceBadgeProps) {
  const label = translations[language].sources.type[type]

  if (type === 'radio') {
    return (
      <span role='img' aria-label={label} className={cn('inline-flex shrink-0 items-center', className)}>
        <SourceTypeIcon type='radio' className='text-zinc-400' />
      </span>
    )
  }

  return (
    <Badge variant='outline' className={cn('shrink-0 gap-1 font-medium', FEED_BADGE_CLASSES[type], className)}>
      <SourceTypeIcon type={type} className='h-3 w-3' />
      {label}
    </Badge>
  )
}
