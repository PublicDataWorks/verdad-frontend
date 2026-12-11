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

// Icon colours for places that show the icon without a badge around it (admin table, detail sheet).
const ICON_COLOR_CLASSES: Record<SourceType, string> = {
  radio: 'text-zinc-500 dark:text-zinc-400',
  youtube: 'text-red-600 dark:text-red-400',
  podcast: 'text-purple-600 dark:text-purple-400'
}

interface SourceTypeIconProps {
  type: SourceType
  /** Accessible name. Leave it out when the type is written next to the icon (the icon is then decorative). */
  label?: string
  /** Colour the icon by type instead of inheriting the text colour */
  colored?: boolean
  className?: string
}

/** The icon of a source type, with no text. */
export function SourceTypeIcon({ type, label, colored = false, className }: SourceTypeIconProps) {
  const Icon = SOURCE_TYPE_ICONS[type] ?? Radio
  const icon = (
    <Icon aria-hidden className={cn('h-3.5 w-3.5 shrink-0', colored && ICON_COLOR_CLASSES[type], className)} />
  )
  if (!label) return icon
  return (
    <span role='img' aria-label={label} title={label} className='inline-flex shrink-0'>
      {icon}
    </span>
  )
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
