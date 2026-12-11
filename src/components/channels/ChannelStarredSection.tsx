import type React from 'react'
import { useMemo, useState } from 'react'
import { Info, Star } from 'lucide-react'
import SnippetCard from '@/components/SnippetCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { translations } from '@/constants/translations'
import { useSnippetSources } from '@/hooks/useSnippetSources'
import { useLanguage } from '@/providers/language'
import type { ChannelStarred } from '@/types/channel'

/** Cards shown before "Show all". */
export const STARRED_PREVIEW_COUNT = 3

interface ChannelStarredSectionProps {
  data: ChannelStarred | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onSnippetClick: (event: React.MouseEvent, id: string) => void
  onStarChange: () => void
  /** Display names for the "Starred by" line. */
  nameOf: (userId: string) => string
}

/** "Starred by the team": snippets of this channel that a member starred. Stays visible when empty. */
const ChannelStarredSection = ({
  data,
  isLoading,
  isError,
  onRetry,
  onSnippetClick,
  onStarChange,
  nameOf
}: ChannelStarredSectionProps) => {
  const { language } = useLanguage()
  const t = translations[language]
  const ts = t.channels.starred
  const [expanded, setExpanded] = useState(false)
  const snippets = data?.snippets ?? []
  const total = data?.total ?? 0
  const visible = expanded ? snippets : snippets.slice(0, STARRED_PREVIEW_COUNT)
  const ids = useMemo(() => visible.map(snippet => snippet.id), [visible])
  const { byId: sources } = useSnippetSources(ids)

  let body = null
  if (isLoading) {
    body = <Skeleton className='h-40 w-full' />
  } else if (isError) {
    body = (
      <div role='alert' className='flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-4 text-sm'>
        <span className='text-destructive'>{ts.error}</span>
        <Button type='button' variant='outline' size='sm' onClick={onRetry}>
          {t.retry}
        </Button>
      </div>
    )
  } else if (snippets.length === 0) {
    body = <p className='rounded-lg border border-dashed p-4 text-sm text-text-secondary'>{ts.empty}</p>
  } else {
    body = (
      <div className='flex flex-col gap-3'>
        {visible.map(snippet => (
          <SnippetCard
            key={`starred-${language}-${snippet.id}`}
            snippet={snippet}
            onSnippetClick={onSnippetClick}
            source={sources.get(snippet.id)}
            onStarChange={onStarChange}
            footerNote={
              <span className='inline-flex items-center gap-1'>
                <Star className='h-3.5 w-3.5 fill-amber-400 text-amber-500' aria-hidden />
                {ts.by(snippet.starred_by.map(nameOf).join(', '))}
              </span>
            }
          />
        ))}
      </div>
    )
  }

  return (
    <section aria-labelledby='channel-starred-title' className='grid gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-1'>
          <h2 id='channel-starred-title' className='flex items-center gap-2 text-lg font-semibold'>
            <Star className='h-5 w-5 fill-amber-400 text-amber-500' aria-hidden />
            {ts.title(total)}
          </h2>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type='button' variant='ghost' size='icon' className='h-7 w-7' aria-label={ts.helpLabel}>
                <Info className='h-4 w-4 text-text-secondary' aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent className='max-w-xs'>{ts.help}</TooltipContent>
          </Tooltip>
        </div>
        {snippets.length > STARRED_PREVIEW_COUNT && (
          <Button
            type='button'
            variant='ghost'
            size='sm'
            className='text-text-blue'
            aria-expanded={expanded}
            onClick={() => setExpanded(value => !value)}
          >
            {expanded ? ts.showLess : ts.showAll(snippets.length)}
          </Button>
        )}
      </div>
      {body}
    </section>
  )
}

export default ChannelStarredSection
