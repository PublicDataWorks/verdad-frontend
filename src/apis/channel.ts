import { timedRpc } from '@/lib/timedRpc'
import type { ResolvedFilters } from '@/hooks/useResolvedFilters'
import type { Snippet } from '@/types/snippet'
import type {
  Channel,
  ChannelDigestSettings,
  ChannelInput,
  ChannelStarred,
  ChannelSummary,
  DigestContent,
  DigestFrequency,
  LeftChannelResult,
  MarkChannelSeenResult
} from '@/types/channel'
import { NEW_COUNT_PAGE_SIZE } from '@/utils/channelFilters'

// None of these RPCs are in TELEMETRY_ARGS_ALLOWLIST on purpose: a channel's name, filters and members can reveal
// what a newsroom is looking into, so their args must not go to PostHog. `fetchChannelNewCount` calls
// `get_snippets`, whose args are already reported for every search.

export const fetchChannels = async (): Promise<ChannelSummary[]> => {
  const { data } = await timedRpc<ChannelSummary[] | null>('list_channels')
  return data ?? []
}

export const fetchChannel = async (channelId: string): Promise<Channel> => {
  const { data } = await timedRpc<Channel>('get_channel', { p_channel_id: channelId })
  return data
}

const channelArgs = (input: ChannelInput) => ({
  p_name: input.name.trim(),
  p_description: input.description.trim(),
  p_filters: input.filters,
  p_search_term: input.searchTerm.trim(),
  p_order_by: input.orderBy
})

export const createChannel = async (input: ChannelInput): Promise<Channel> => {
  const { data } = await timedRpc<Channel>('create_channel', channelArgs(input))
  return data
}

/** Full replace: every field is sent. */
export const updateChannel = async (channelId: string, input: ChannelInput): Promise<Channel> => {
  const { data } = await timedRpc<Channel>('update_channel', { p_channel_id: channelId, ...channelArgs(input) })
  return data
}

export const deleteChannel = async (channelId: string): Promise<{ id: string }> => {
  const { data } = await timedRpc<{ id: string }>('delete_channel', { p_channel_id: channelId })
  return data
}

export const addChannelMember = async (channelId: string, email: string): Promise<Channel> => {
  const { data } = await timedRpc<Channel>('add_channel_member', {
    p_channel_id: channelId,
    p_email: email.trim()
  })
  return data
}

/** The owner gets the updated channel back; a member who removed themself gets `{ id, left: true }`. */
export const removeChannelMember = async (channelId: string, userId: string): Promise<Channel | LeftChannelResult> => {
  const { data } = await timedRpc<Channel | LeftChannelResult>('remove_channel_member', {
    p_channel_id: channelId,
    p_user_id: userId
  })
  return data
}

export const setChannelPublished = async (channelId: string, published: boolean): Promise<Channel> => {
  const { data } = await timedRpc<Channel>('set_channel_published', {
    p_channel_id: channelId,
    p_published: published
  })
  return data
}

export const fetchChannelStarred = async ({
  channelId,
  filter,
  language,
  searchTerm = '',
  limit = 12
}: {
  channelId: string
  /** The resolved `p_filter`, the same object the feed sends to `get_snippets`. */
  filter: Partial<ResolvedFilters>
  language: string
  searchTerm?: string
  limit?: number
}): Promise<ChannelStarred> => {
  const { data } = await timedRpc<ChannelStarred | null>('get_channel_starred', {
    p_channel_id: channelId,
    p_filter: filter,
    p_language: language,
    p_search_term: searchTerm,
    p_limit: limit
  })
  return { snippets: data?.snippets ?? [], total: data?.total ?? 0 }
}

export const markChannelSeen = async (channelId: string): Promise<MarkChannelSeenResult> => {
  const { data } = await timedRpc<MarkChannelSeenResult>('mark_channel_seen', { p_channel_id: channelId })
  return data
}

export const setChannelDigest = async (
  channelId: string,
  settings: { frequency: DigestFrequency; weekday: number; content: DigestContent }
): Promise<ChannelDigestSettings> => {
  const { data } = await timedRpc<ChannelDigestSettings>('set_channel_digest', {
    p_channel_id: channelId,
    p_frequency: settings.frequency,
    p_weekday: settings.weekday,
    p_content: settings.content
  })
  return data
}

interface NewCountResult {
  snippets: Pick<Snippet, 'id' | 'recorded_at'>[] | null
}

/**
 * The newest rows of a channel's feed, for the "new" badge: one cheap page (no total count), latest first.
 * The caller counts the rows recorded after its last visit.
 */
export const fetchChannelNewCount = async ({
  filter,
  language,
  searchTerm = '',
  abortSignal
}: {
  filter: Partial<ResolvedFilters>
  language: string
  searchTerm?: string
  abortSignal?: AbortSignal
}): Promise<Pick<Snippet, 'id' | 'recorded_at'>[]> => {
  const { data } = await timedRpc<NewCountResult | null>(
    'get_snippets',
    {
      p_language: language,
      p_filter: filter,
      page: 0,
      page_size: NEW_COUNT_PAGE_SIZE,
      p_order_by: 'latest',
      p_search_term: searchTerm,
      p_include_count: false
    },
    { abortSignal }
  )
  return data?.snippets ?? []
}
