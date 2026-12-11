import { format } from 'date-fns-tz'
import type { Language } from '@/providers/language'
import { formatRelativeTime } from '@/utils/relativeTime'

interface RelativeTimeProps {
  iso: string | null | undefined
  language: Language
  /** Wraps the relative text, e.g. "Checked {when}" */
  render?: (when: string) => string
  fallback?: string
}

export const formatAbsolute = (iso: string): string => format(new Date(iso), 'MMM d, yyyy HH:mm zzz')

/** "12 minutes ago" with the absolute time as a tooltip. */
const RelativeTime = ({ iso, language, render, fallback = '' }: RelativeTimeProps) => {
  const relative = formatRelativeTime(iso, language)
  if (!iso || !relative) return fallback ? <span>{fallback}</span> : null
  return (
    <time dateTime={iso} title={formatAbsolute(iso)}>
      {render ? render(relative) : relative}
    </time>
  )
}

export default RelativeTime
