import type React from 'react'
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import InfiniteScroll from 'react-infinite-scroll-component'
import { FileX, Loader } from 'lucide-react'
import SnippetCard from '@/components/SnippetCard'
import { Button } from '@/components/ui/button'
import { PAGE_SIZE } from '@/constants'
import { translations } from '@/constants/translations'
import type { ResolvedFilters } from '@/hooks/useResolvedFilters'
import { useSnippets } from '@/hooks/useSnippets'
import { usePagedSnippetSources } from '@/hooks/useSnippetSources'
import { isTimeoutError } from '@/lib/timedRpc'
import { useLanguage } from '@/providers/language'
import type { Channel, ChannelOrderBy } from '@/types/channel'
import { earlierDividerIndex, isNewSince } from '@/utils/channelFilters'

interface ChannelFeedProps {
  channel: Channel
  rpcFilter: Partial<ResolvedFilters>
  ready: boolean
  /** My previous visit; null on a first visit (no "New" pills). */
  previousSeenAt: string | null
  editUrl: string
  onSnippetClick: (event: React.MouseEvent, id: string) => void
  onStarChange: () => void
}

/** The channel's raw feed: `get_snippets` with the saved filters, the same cards and infinite scroll as search. */
const ChannelFeed = ({
  channel,
  rpcFilter,
  ready,
  previousSeenAt,
  editUrl,
  onSnippetClick,
  onStarChange
}: ChannelFeedProps) => {
  const { language } = useLanguage()
  const t = translations[language]
  const tf = t.channels.feed
  const { data, error, fetchNextPage, hasNextPage, status, refetch } = useSnippets({
    pageSize: PAGE_SIZE,
    filters: rpcFilter,
    language,
    orderBy: channel.order_by,
    searchTerm: channel.search_term,
    enabled: ready
  })
  const sourcesById = usePagedSnippetSources(data?.pages)
  const snippets = data?.pages.flatMap(page => page.snippets) ?? []
  const total = data?.pages[0]?.total_snippets
  const locale = language === 'spanish' ? 'es' : 'en'

  // "New" marks only make sense when the newest recordings come first.
  const marksNew = channel.order_by === 'latest'
  const dividerAt = marksNew ? earlierDividerIndex(snippets, previousSeenAt) : -1

  const orderLabels: Record<ChannelOrderBy, string> = {
    latest: t.sortBy.mostRecentRecordings,
    activities: t.sortBy.mostRecentActivities,
    upvotes: t.sortBy.mostUpvotes,
    comments: t.sortBy.mostComments
  }

  let body = null
  if (status === 'error') {
    body = (
      <div role='alert' className='flex flex-col items-center gap-3 p-4 text-center'>
        <p className='text-destructive'>{isTimeoutError(error) ? t.snippetsTimeout : t.snippetsLoadError}</p>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          {t.retry}
        </Button>
      </div>
    )
  } else if (status === 'pending') {
    body = (
      <div className='flex justify-center p-8'>
        <Loader className='h-6 w-6 animate-spin text-primary' aria-label={t.channels.loading} />
      </div>
    )
  } else if (snippets.length === 0) {
    body = (
      <div className='flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center'>
        <FileX className='h-10 w-10 text-muted-foreground' aria-hidden />
        <p className='font-medium'>{tf.empty}</p>
        {channel.my_role === 'owner' && (
          <>
            <p className='text-sm text-text-secondary'>{tf.emptyOwnerHint}</p>
            <Button asChild variant='outline' size='sm'>
              <Link to={editUrl} className='no-underline'>
                {t.channels.actions.editFilters}
              </Link>
            </Button>
          </>
        )}
      </div>
    )
  } else {
    body = (
      <InfiniteScroll
        dataLength={snippets.length}
        next={fetchNextPage}
        hasMore={hasNextPage}
        className='flex flex-col gap-3'
        scrollableTarget='scrollableDiv'
        loader={
          <div className='my-4 flex w-full justify-center'>
            <Loader className='h-6 w-6 animate-spin text-primary' />
          </div>
        }
        endMessage={<div className='my-4 flex w-full justify-center'>{t.noMoreSnippets}</div>}
        scrollThreshold={0.8}
      >
        {snippets.map((snippet, index) => (
          <Fragment key={`${language}-${snippet.id}`}>
            {index === dividerAt && (
              <div role='separator' aria-label={t.channels.earlier} className='my-2 flex items-center gap-3'>
                <span className='h-px flex-1 bg-zinc-300 dark:bg-zinc-700' />
                <span className='text-xs font-medium uppercase tracking-wide text-text-secondary'>
                  {t.channels.earlier}
                </span>
                <span className='h-px flex-1 bg-zinc-300 dark:bg-zinc-700' />
              </div>
            )}
            <SnippetCard
              snippet={snippet}
              searchTerm={channel.search_term}
              onSnippetClick={onSnippetClick}
              source={sourcesById.get(snippet.id)}
              onStarChange={onStarChange}
              isNew={marksNew && isNewSince(snippet, previousSeenAt)}
            />
          </Fragment>
        ))}
      </InfiniteScroll>
    )
  }

  return (
    <section aria-labelledby='channel-feed-title' className='grid gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 id='channel-feed-title' className='text-lg font-semibold'>
          {typeof total === 'number' ? tf.title(total.toLocaleString(locale)) : tf.titleNoCount}
        </h2>
        <span className='text-sm text-text-secondary'>
          {tf.sortedBy(orderLabels[channel.order_by] ?? orderLabels.latest)}
        </span>
      </div>
      {body}
    </section>
  )
}

export default ChannelFeed
