import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import ChannelsIndex from '@/components/channels/ChannelsIndex'
import ChannelsSidebar from '@/components/channels/ChannelsSidebar'
import ChannelView from '@/components/channels/ChannelView'
import { channelsPadding } from '@/components/channels/channelsLayout'
import { useSidebar } from '@/providers/sidebar'
import { rememberChannelId } from '@/utils/channelNav'

/** Channels mode, for `/channels` and `/channels/:channelId`: the channel list beside the index or one channel. */
const ChannelsPage = () => {
  const { channelId } = useParams<{ channelId: string }>()
  const { showSidebar } = useSidebar()

  useEffect(() => {
    if (channelId) rememberChannelId(channelId)
  }, [channelId])

  return (
    <div className='flex h-[calc(-60px+100svh)] flex-1 rounded-lg bg-background-gray-light'>
      {showSidebar && <ChannelsSidebar />}
      <main className='flex min-w-0 flex-1 flex-col'>
        {channelId ? (
          <ChannelView key={channelId} channelId={channelId} />
        ) : (
          <div className={`${channelsPadding(showSidebar)} custom-scrollbar flex-1 overflow-y-auto pt-6`}>
            <ChannelsIndex />
          </div>
        )}
      </main>
    </div>
  )
}

export default ChannelsPage
