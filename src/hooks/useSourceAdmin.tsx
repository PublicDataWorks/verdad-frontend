import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addFeedSource,
  fetchSourceChanges,
  fetchSourceStats,
  setSourceStatus,
  suggestRadioStation
} from '@/apis/sourceAdmin'
import { resolveFeedSource } from '@/apis/feedSourceResolve'
import { useAuth } from '@/providers/auth'
import type { AddFeedSourceInput, AdminSettableStatus, SuggestStationInput } from '@/types/sourceAdmin'

export const sourceKeys = {
  all: ['sources'] as const,
  stats: () => [...sourceKeys.all, 'stats'] as const,
  changes: (id: string) => [...sourceKeys.all, 'changes', id] as const
}

export const useSourceStats = () =>
  useQuery({
    queryKey: sourceKeys.stats(),
    queryFn: fetchSourceStats,
    staleTime: 60 * 1000
  })

export const useSourceChanges = (id?: string) =>
  useQuery({
    queryKey: sourceKeys.changes(id ?? ''),
    queryFn: async () => fetchSourceChanges(id ?? ''),
    enabled: Boolean(id)
  })

// No optimistic updates: wait for the RPC, then refetch stats and history (the table is small).
const useInvalidateSources = () => {
  const queryClient = useQueryClient()
  return async () => queryClient.invalidateQueries({ queryKey: sourceKeys.all })
}

export const useAddFeedSource = () => {
  const invalidate = useInvalidateSources()
  return useMutation({
    mutationFn: async (input: AddFeedSourceInput) => addFeedSource(input),
    onSuccess: invalidate
  })
}

export const useSuggestRadioStation = () => {
  const invalidate = useInvalidateSources()
  return useMutation({
    mutationFn: async (input: SuggestStationInput) => suggestRadioStation(input),
    onSuccess: invalidate
  })
}

export interface SetSourceStatusVariables {
  sourceId: string
  status: AdminSettableStatus
  reason: string
}

export const useSetSourceStatus = () => {
  const invalidate = useInvalidateSources()
  return useMutation({
    mutationFn: async ({ sourceId, status, reason }: SetSourceStatusVariables) =>
      setSourceStatus(sourceId, status, reason),
    onSuccess: invalidate
  })
}

/** Looks a pasted link up through the backend server with the current session's token. */
export const useResolveFeedSource = () => {
  const { session } = useAuth()
  const accessToken = session?.access_token
  return useMutation({
    mutationFn: async (url: string) => {
      if (!accessToken) throw new Error('Not logged in')
      return resolveFeedSource({ url, accessToken, baseUrl: import.meta.env.VITE_BASE_URL })
    }
  })
}
