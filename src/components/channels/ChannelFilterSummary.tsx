import { AlertTriangle } from 'lucide-react'
import { SourceTypeIcon } from '@/components/SourceBadge'
import { translations } from '@/constants/translations'
import { useFilters } from '@/hooks/useFilterOptions'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/language'
import type { ChannelFilters, ChannelLabelName } from '@/types/channel'
import type { ChipCopy } from '@/utils/channelFilters'
import { summarizeChannelFilters } from '@/utils/channelFilters'

interface ChannelFilterSummaryProps {
  filters: ChannelFilters
  searchTerm: string
  /** From `get_channel`. Left out for unsaved filters: the filter options' labels are used. */
  labelNames?: ChannelLabelName[]
  /** `missing_label_count` from `get_channel`. */
  missingLabelCount?: number
  className?: string
}

/** Read-only chips for a channel's filters. Source codes show their name once the filter options load. */
const ChannelFilterSummary = ({
  filters,
  searchTerm,
  labelNames,
  missingLabelCount,
  className
}: ChannelFilterSummaryProps) => {
  const { language } = useLanguage()
  const t = translations[language]
  const tc = t.channels
  const { data: options } = useFilters(language)

  const copy: ChipCopy = {
    sourceTypes: t.sources.type,
    spectrum: {
      left: t.left,
      'center-left': t['center-left'],
      center: t.center,
      'center-right': t['center-right'],
      right: t.right
    },
    label: tc.chip.label,
    search: tc.chip.search,
    deletedLabels: tc.chip.deletedLabels
  }
  const optionLabels = options?.labels.items.map(item => ({ id: item.value, text: item.label }))
  const chips = summarizeChannelFilters(filters, searchTerm, {
    language,
    copy,
    sourceOptions: options?.sources,
    languageOptions: options?.languages,
    labelNames: labelNames ?? optionLabels,
    missingLabelCount
  })

  return (
    <ul aria-label={tc.filterSummaryLabel} className={cn('flex flex-wrap gap-1.5', className)}>
      {chips.length === 0 ? (
        <li className='rounded-full border px-2.5 py-0.5 text-xs text-text-secondary'>{tc.chip.noFilters}</li>
      ) : (
        chips.map(chip => (
          <li
            key={`${chip.kind}-${chip.value}`}
            className={cn(
              'inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs',
              chip.missing
                ? 'border-amber-400 bg-amber-50 text-amber-900 line-through dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200'
                : 'border-zinc-300 bg-background-gray-lightest text-text-primary dark:border-zinc-700'
            )}
          >
            {chip.sourceType && <SourceTypeIcon type={chip.sourceType} colored />}
            {chip.missing && <AlertTriangle className='h-3 w-3' aria-hidden />}
            <span className='truncate'>{chip.text}</span>
            {chip.missing && <span className='sr-only'>({tc.chip.missing})</span>}
          </li>
        ))
      )}
    </ul>
  )
}

export default ChannelFilterSummary
