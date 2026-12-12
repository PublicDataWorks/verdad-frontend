import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import {
  addChannelMember,
  createChannel,
  deleteChannel,
  fetchChannel,
  fetchChannelNewCount,
  fetchChannels,
  fetchChannelStarred,
  markChannelSeen,
  removeChannelMember,
  setChannelDigest,
  setChannelPublished,
  updateChannel
} from '@/apis/channel'
import type { ResolvedFilters } from './useResolvedFilters'
import type {
  Channel,
  ChannelInput,
  ChannelSummary,
  DigestContent,
  DigestFrequency,
  LeftChannelResult
} from '@/types/channel'
import { countNewSince } from '@/utils/channelFilters'
import { isChannelNotFound } from '@/utils/errors'

export const channelKeys = {
  all: ['channels'] as const,
  list: () => [...channelKeys.all, 'list'] as const,
  detail: (id: string) => [...channelKeys.all, 'detail', id] as const,
  starredAll: (id: string) => [...channelKeys.all, 'starred', id] as const,
  starred: (id: string, language: string) => [...channelKeys.starredAll(id), { language }] as const,
  newCountAll: (id: string) => [...channelKeys.all, 'new', id] as const,
  newCount: (id: string, lastSeenAt: string) => [...channelKeys.newCountAll(id), lastSeenAt] as const
}

/** How many channels in the list get a "new" badge; each costs one `get_snippets` call. */
export const NEW_BADGE_LIMIT = 12
const FIVE_MINUTES = 5 * 60 * 1000

export const useChannels = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: channelKeys.list(),
    queryFn: fetchChannels,
    staleTime: 60 * 1000,
    enabled
  })

export const useChannel = (id: string | undefined) =>
  useQuery({
    queryKey: channelKeys.detail(id ?? ''),
    queryFn: async () => fetchChannel(id ?? ''),
    enabled: Boolean(id),
    // "Channel not found" also means "no access": asking again will not change it.
    retry: (failureCount, error) => !isChannelNotFound(error) && failureCount < 2
  })

export const useChannelStarred = (
  channel: Pick<Channel, 'id' | 'search_term'> | undefined,
  rpcFilter: Partial<ResolvedFilters>,
  language: string,
  enabled: boolean
) =>
  useQuery({
    queryKey: channelKeys.starred(channel?.id ?? '', language),
    queryFn: async () =>
      fetchChannelStarred({
        channelId: channel?.id ?? '',
        filter: rpcFilter,
        language,
        searchTerm: channel?.search_term ?? ''
      }),
    enabled: enabled && Boolean(channel)
  })

/**
 * Snippets recorded since my last visit, from one cheap page of the feed. Disabled for a channel I never opened
 * (the list shows "not opened yet" instead). Errors stay silent: the badge is a hint.
 */
export const useChannelNewCount = (
  channel: Pick<ChannelSummary, 'id' | 'last_seen_at' | 'search_term'>,
  rpcFilter: Partial<ResolvedFilters>,
  language: string,
  enabled: boolean
) => {
  const lastSeenAt = channel.last_seen_at
  return useQuery({
    queryKey: channelKeys.newCount(channel.id, lastSeenAt ?? ''),
    queryFn: async ({ signal }) =>
      fetchChannelNewCount({ filter: rpcFilter, language, searchTerm: channel.search_term, abortSignal: signal }),
    enabled: enabled && Boolean(lastSeenAt),
    staleTime: FIVE_MINUTES,
    refetchOnWindowFocus: false,
    retry: false,
    select: rows => countNewSince(rows, lastSeenAt)
  })
}

/** No optimistic updates: wait for the RPC, keep the returned channel and refetch the list. */
const storeChannel = async (queryClient: QueryClient, channel: Channel, { filtersChanged = false } = {}) => {
  queryClient.setQueryData(channelKeys.detail(channel.id), channel)
  const pending = [queryClient.invalidateQueries({ queryKey: channelKeys.list() })]
  if (filtersChanged) {
    pending.push(queryClient.invalidateQueries({ queryKey: channelKeys.starredAll(channel.id) }))
    // The "new" badge counts rows of the saved filters; its key holds only the last visit.
    pending.push(queryClient.invalidateQueries({ queryKey: channelKeys.newCountAll(channel.id) }))
  }
  await Promise.all(pending)
}

const forgetChannel = async (queryClient: QueryClient, id: string) => {
  queryClient.removeQueries({ queryKey: channelKeys.detail(id) })
  queryClient.removeQueries({ queryKey: channelKeys.starredAll(id) })
  await queryClient.invalidateQueries({ queryKey: channelKeys.list() })
}

export const useMarkChannelSeen = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => markChannelSeen(id),
    onSuccess: (result, id) => {
      queryClient.setQueryData<ChannelSummary[]>(channelKeys.list(), list =>
        list?.map(entry => (entry.id === id ? { ...entry, last_seen_at: result.last_seen_at } : entry))
      )
    }
  })
}

export const useCreateChannel = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ChannelInput) => createChannel(input),
    onSuccess: async channel => storeChannel(queryClient, channel)
  })
}

export const useUpdateChannel = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: ChannelInput }) => updateChannel(id, input),
    onSuccess: async channel => storeChannel(queryClient, channel, { filtersChanged: true })
  })
}

export const useDeleteChannel = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => deleteChannel(id),
    onSuccess: async (_result, id) => forgetChannel(queryClient, id)
  })
}

export const useAddChannelMember = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, email }: { id: string; email: string }) => addChannelMember(id, email),
    // A new member's stars join the starred section.
    onSuccess: async channel => storeChannel(queryClient, channel, { filtersChanged: true })
  })
}

const hasLeft = (result: Channel | LeftChannelResult): result is LeftChannelResult =>
  'left' in result && result.left === true

export const useRemoveChannelMember = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, userId }: { id: string; userId: string }) => removeChannelMember(id, userId),
    onSuccess: async (result, { id }) => {
      if (hasLeft(result)) await forgetChannel(queryClient, id)
      else await storeChannel(queryClient, result, { filtersChanged: true })
    }
  })
}

export const useSetChannelPublished = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, published }: { id: string; published: boolean }) => setChannelPublished(id, published),
    // Unpublishing someone else's channel as a moderator can leave me with no role: it is gone from my view.
    onSuccess: async channel =>
      channel.my_role === null ? forgetChannel(queryClient, channel.id) : storeChannel(queryClient, channel)
  })
}

export const useSetChannelDigest = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...settings
    }: {
      id: string
      frequency: DigestFrequency
      weekday: number
      content: DigestContent
    }) => setChannelDigest(id, settings),
    onSuccess: (digest, { id }) => {
      queryClient.setQueryData<Channel>(channelKeys.detail(id), channel => (channel ? { ...channel, digest } : channel))
    }
  })
}
