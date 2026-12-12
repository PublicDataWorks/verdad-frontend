import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CHANNELS_PATH, SEARCH_PATH } from '@/constants/routes'
import { translations } from '@/constants/translations'
import { channelKeys, useChannel, useChannelStarred, useMarkChannelSeen } from '@/hooks/useChannels'
import { useChannelRpcFilter } from '@/hooks/useChannelRpcFilter'
import { useIsAdmin } from '@/hooks/usePermission'
import { useUsers } from '@/hooks/useUsers'
import { useAuth } from '@/providers/auth'
import { useLanguage } from '@/providers/language'
import { useSidebar } from '@/providers/sidebar'
import { channelsPadding } from './channelsLayout'
import type { Channel } from '@/types/channel'
import { channelToSearchParams } from '@/utils/channelFilters'
import { channelPrevSeenKey, channelScrollKey, rememberChannelId } from '@/utils/channelNav'
import { isChannelNotFound } from '@/utils/errors'
import ChannelDeleteDialog from './ChannelDeleteDialog'
import ChannelDigestDialog from './ChannelDigestDialog'
import ChannelFeed from './ChannelFeed'
import ChannelFormDialog from './ChannelFormDialog'
import type { ChannelDialog } from './ChannelHeader'
import ChannelHeader from './ChannelHeader'
import ChannelPublishDialog from './ChannelPublishDialog'
import ChannelShareDialog from './ChannelShareDialog'
import ChannelStarredSection from './ChannelStarredSection'

/** Display names for user ids: the channel's own people first, then the `['users']` cache. */
const useNameOf = (channel: Channel | undefined) => {
  const { user } = useAuth()
  const { language } = useLanguage()
  const { you } = translations[language].channels.starred
  const { data: users } = useUsers({ enabled: Boolean(channel) })
  return useCallback(
    (id: string) => {
      if (id === user?.id) return you
      if (channel?.owner.id === id) return channel.owner.name
      const member = channel?.members.find(entry => entry.id === id)
      if (member) return member.name
      return users?.find(entry => entry.id === id)?.raw_user_meta_data.name ?? '…'
    },
    [channel, users, user?.id, you]
  )
}

/** One channel: loads it, marks it seen once, and shows the header, the starred section and the feed. */
const ChannelView = ({ channelId }: { channelId: string }) => {
  const { language } = useLanguage()
  const t = translations[language]
  const tc = t.channels
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showSidebar } = useSidebar()
  const { data: isAdmin } = useIsAdmin()
  const { data: channel, error, isError, isLoading, refetch } = useChannel(channelId)
  const { filter, isReady } = useChannelRpcFilter(channel?.filters, language)
  const starred = useChannelStarred(channel, filter, language, isReady)
  const nameOf = useNameOf(channel)
  const [dialog, setDialog] = useState<ChannelDialog | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // "New since last visit": mark once per mount, keep the value from before this visit.
  // Coming Back from a snippet remounts this page, and that visit would count as "seen": reuse the value kept
  // when the snippet was opened.
  const [previousSeenAt, setPreviousSeenAt] = useState<string | null>(() => {
    const kept = localStorage.getItem(channelPrevSeenKey(channelId))
    localStorage.removeItem(channelPrevSeenKey(channelId))
    return kept || null
  })
  const markedRef = useRef(false)
  const { mutate: markSeen } = useMarkChannelSeen()
  useEffect(() => {
    if (!channel || markedRef.current) return
    markedRef.current = true
    markSeen(channel.id, {
      onSuccess: result => setPreviousSeenAt(current => current ?? result.previous_seen_at)
    })
  }, [channel, markSeen])

  const notFound = isError && isChannelNotFound(error)
  useEffect(() => {
    // Do not send the mode toggle back to a channel I cannot open.
    if (notFound) rememberChannelId(null)
  }, [notFound])

  // Back from a snippet: restore where I was.
  const restoredRef = useRef(false)
  useEffect(() => {
    if (restoredRef.current || !channel || !scrollRef.current) return
    restoredRef.current = true
    const stored = localStorage.getItem(channelScrollKey(channelId))
    if (stored) {
      localStorage.removeItem(channelScrollKey(channelId))
      // Wait one frame so the cached feed is laid out.
      requestAnimationFrame(() => scrollRef.current?.scrollTo(0, Number(stored)))
    }
  }, [channel, channelId])

  const onSnippetClick = (event: React.MouseEvent, snippetId: string) => {
    if (event.ctrlKey || event.metaKey) {
      window.open(`/snippet/${snippetId}`, '_blank')
      return
    }
    localStorage.setItem(channelScrollKey(channelId), String(scrollRef.current?.scrollTop ?? 0))
    if (previousSeenAt) localStorage.setItem(channelPrevSeenKey(channelId), previousSeenAt)
    navigate(`/snippet/${snippetId}`)
  }

  const onStarChange = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: channelKeys.starredAll(channelId) })
  }, [queryClient, channelId])

  const padding = channelsPadding(showSidebar)

  let content = null
  if (notFound) {
    content = (
      <div className='mx-auto grid max-w-md justify-items-center gap-3 rounded-lg bg-background-gray-lightest p-8 text-center'>
        <p className='font-medium'>{tc.notFound}</p>
        <Button asChild variant='outline' size='sm'>
          <Link to={CHANNELS_PATH} className='no-underline'>
            {tc.backToList}
          </Link>
        </Button>
      </div>
    )
  } else if (isError) {
    content = (
      <div role='alert' className='grid justify-items-center gap-3 p-6 text-center'>
        <p className='text-destructive'>{tc.errors.generic}</p>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          {t.retry}
        </Button>
      </div>
    )
  } else if (isLoading || !channel) {
    content = (
      <div className='grid gap-3 rounded-lg bg-background-gray-lightest p-6' aria-busy='true'>
        <span className='sr-only'>{tc.loading}</span>
        <Skeleton className='h-8 w-1/2' />
        <Skeleton className='h-4 w-3/4' />
        <Skeleton className='h-6 w-2/3' />
        <Skeleton className='h-8 w-1/2' />
      </div>
    )
  } else {
    const editUrl = `${SEARCH_PATH}?${channelToSearchParams(channel).toString()}`
    content = (
      <div className='grid gap-6 pb-8'>
        <ChannelHeader channel={channel} isAdmin={isAdmin === true} onOpenDialog={setDialog} />
        <ChannelStarredSection
          data={starred.data}
          isLoading={!isReady || starred.isLoading}
          isError={starred.isError}
          onRetry={() => void starred.refetch()}
          onSnippetClick={onSnippetClick}
          onStarChange={onStarChange}
          nameOf={nameOf}
        />
        <ChannelFeed
          channel={channel}
          rpcFilter={filter}
          ready={isReady}
          previousSeenAt={previousSeenAt}
          editUrl={editUrl}
          onSnippetClick={onSnippetClick}
          onStarChange={onStarChange}
        />
      </div>
    )
  }

  const close = () => setDialog(null)

  return (
    <>
      <div ref={scrollRef} id='scrollableDiv' className={`${padding} custom-scrollbar flex-1 overflow-y-scroll pt-6`}>
        {content}
      </div>
      {channel && dialog === 'rename' && <ChannelFormDialog mode='edit' channel={channel} onClose={close} />}
      {channel && dialog === 'share' && <ChannelShareDialog channel={channel} onClose={close} />}
      {channel && dialog === 'publish' && <ChannelPublishDialog channel={channel} onClose={close} />}
      {channel && (dialog === 'delete' || dialog === 'leave') && (
        <ChannelDeleteDialog channel={channel} mode={dialog} onClose={close} />
      )}
      {channel && dialog === 'digest' && (
        <ChannelDigestDialog channel={channel} rpcFilter={filter} ready={isReady} onClose={close} />
      )}
    </>
  )
}

export default ChannelView
