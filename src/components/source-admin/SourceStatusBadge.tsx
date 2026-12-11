import { AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { SourceStatus } from '@/types/sourceAdmin'
import type { SourceHealth } from '@/utils/sourceAdmin'
import type { Language } from '@/providers/language'
import { translations } from '@/constants/translations'

const STATUS_CLASSES: Record<SourceStatus, string> = {
  active: 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300',
  probation: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300',
  candidate: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  paused: 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  retired: 'border-zinc-200 bg-transparent text-zinc-500 line-through dark:border-zinc-800'
}

interface StatusBadgeProps {
  status: SourceStatus
  language: Language
}

export const StatusBadge = ({ status, language }: StatusBadgeProps) => {
  const t = translations[language].sourceAdmin
  const hint = status === 'probation' || status === 'candidate' ? t.statusHint[status] : null
  const badge = (
    <Badge variant='outline' className={cn('whitespace-nowrap font-medium', STATUS_CLASSES[status])}>
      {t.status[status]}
    </Badge>
  )
  if (!hint) return badge
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type='button'
          className='inline-flex rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring'
        >
          {badge}
        </button>
      </TooltipTrigger>
      <TooltipContent className='max-w-xs'>{hint}</TooltipContent>
    </Tooltip>
  )
}

interface HealthFlagProps {
  health: SourceHealth
  failures: number
  language: Language
}

/** "Stopped" or "Failing" with an icon and a word, never colour alone. Renders nothing for other states. */
export const HealthFlag = ({ health, failures, language }: HealthFlagProps) => {
  const t = translations[language].sourceAdmin
  if (health !== 'stopped' && health !== 'failing') return null
  const isStopped = health === 'stopped'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type='button'
          className={cn(
            'inline-flex items-center gap-1 whitespace-nowrap rounded-md text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isStopped ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
          )}
        >
          <AlertTriangle className='h-3.5 w-3.5' aria-hidden />
          {isStopped ? t.healthStopped : t.healthFailing}
        </button>
      </TooltipTrigger>
      <TooltipContent className='max-w-xs'>{isStopped ? t.healthStoppedHint : t.failedChecks(failures)}</TooltipContent>
    </Tooltip>
  )
}
