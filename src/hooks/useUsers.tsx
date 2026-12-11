import { useQuery } from '@tanstack/react-query'
import { timedRpc } from '@/lib/timedRpc'

// Minimal local shape of the `get_users` RPC result (Supabase types are not generated yet).
export interface AppUser {
  id: string
  email: string
  raw_user_meta_data?: { name?: string; avatar_url?: string }
}

export interface NamedAppUser extends AppUser {
  raw_user_meta_data: { name: string; avatar_url: string }
}

export const userKeys = {
  all: ['users'] as const
}

export const fetchAllUsers = async (): Promise<AppUser[]> => {
  const { data } = await timedRpc<AppUser[] | null>('get_users')
  return data ?? []
}

/** Every user with a display name (falls back to the email). Shares the `['users']` cache app-wide. */
export function useUsers({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: userKeys.all,
    queryFn: fetchAllUsers,
    enabled,
    select: (users): NamedAppUser[] =>
      users.map(entry => ({
        ...entry,
        raw_user_meta_data: {
          name: entry.raw_user_meta_data?.name || entry.email,
          avatar_url: entry.raw_user_meta_data?.avatar_url || ''
        }
      }))
  })
}

/**
 * The display name of a user uuid. `null` uuid (a change PDW made with the service role) gives `pdwLabel`; an id not
 * in the list gives `unknownLabel`; while the list loads it gives `undefined`.
 */
export function useUserName(
  id: string | null | undefined,
  { pdwLabel, unknownLabel }: { pdwLabel: string; unknownLabel: string }
): string | undefined {
  const { data, isLoading } = useUsers()
  if (!id) return pdwLabel
  if (isLoading) return undefined
  return data?.find(user => user.id === id)?.raw_user_meta_data.name ?? unknownLabel
}
