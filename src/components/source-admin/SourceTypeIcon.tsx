import { Podcast, Radio, Youtube } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SourceType } from '@/types/sourceAdmin'

const ICONS = { radio: Radio, youtube: Youtube, podcast: Podcast } as const

const COLORS: Record<SourceType, string> = {
  radio: 'text-zinc-500 dark:text-zinc-400',
  youtube: 'text-red-600 dark:text-red-400',
  podcast: 'text-purple-600 dark:text-purple-400'
}

interface SourceTypeIconProps {
  type: SourceType
  /** Accessible name; leave out when the type is written next to the icon */
  label?: string
  className?: string
}

/** Admin-table icon for a source type. VER-526 adds a shared `SourceTypeIcon` in `SourceBadge.tsx`; merge later. */
const SourceTypeIcon = ({ type, label, className }: SourceTypeIconProps) => {
  const Icon = ICONS[type] ?? Radio
  const icon = <Icon className={cn('h-4 w-4 shrink-0', COLORS[type], className)} aria-hidden />
  if (!label) return icon
  return (
    <span role='img' aria-label={label} title={label} className='inline-flex'>
      {icon}
    </span>
  )
}

export default SourceTypeIcon
