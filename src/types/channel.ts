import type { PoliticalSpectrum } from '@/hooks/useSnippetFilters'
import type { Snippet } from '@/types/snippet'
import type { SourceType } from '@/types/source'

// Shapes of the channel RPCs (backend `supabase/migrations/20261212100000_channels.sql`). `rpc<T>()` trusts them; nothing validates them.

/** The filters a channel keeps. Personal keys ("by me") and trending-card keys are never saved. */
export interface ChannelFilters {
  languages?: string[]
  states?: string[]
  sources?: string[]
  /** Saved as is and resolved into source codes at read time, so "all YouTube" stays true as sources are added. */
  sourceTypes?: SourceType[]
  labels?: string[]
  politicalSpectrum?: PoliticalSpectrum
}

export type ChannelOrderBy = 'latest' | 'activities' | 'upvotes' | 'comments'

export const CHANNEL_ORDERS: readonly ChannelOrderBy[] = ['latest', 'activities', 'upvotes', 'comments']

/** My relation to a channel. The owner is never a member row. */
export type ChannelRole = 'owner' | 'member' | 'published'

export interface ChannelSummary {
  id: string
  name: string
  description: string
  filters: ChannelFilters
  search_term: string
  order_by: ChannelOrderBy
  owner_id: string
  /** Null only in the answer to unpublishing a channel I neither own nor belong to: I can no longer see it. */
  my_role: ChannelRole | null
  is_published: boolean
  published_at: string | null
  /** Invited people; the owner is not counted. */
  member_count: number
  /** Mine; null when I never opened the channel. */
  last_seen_at: string | null
  created_at: string
  updated_at: string
}

export interface ChannelPerson {
  id: string
  email: string
  name: string
  avatar_url: string | null
}

export interface ChannelMember extends ChannelPerson {
  added_at: string
  /** False while the person is not an admin: they cannot open channels in v1. */
  can_open: boolean
}

export interface ChannelLabelName {
  id: string
  text: string
  text_spanish: string | null
}

export type DigestFrequency = 'off' | 'daily' | 'weekly'
export type DigestContent = 'starred' | 'starred_and_new'

export interface ChannelDigestSettings {
  frequency: DigestFrequency
  /** 0 = Sunday. Used when weekly. */
  weekday: number
  content: DigestContent
  last_sent_at: string | null
}

export interface Channel extends ChannelSummary {
  owner: ChannelPerson
  /** Only for the owner and members; [] for a published-only viewer. */
  members: ChannelMember[]
  label_names: ChannelLabelName[]
  /** Saved label ids that no longer exist. */
  missing_label_count: number
  digest: ChannelDigestSettings
}

/** A `get_snippets` snippet plus who of the channel starred it. */
export interface StarredSnippet extends Snippet {
  starred_by: string[]
  last_starred_at: string
}

export interface ChannelStarred {
  snippets: StarredSnippet[]
  /** Before the limit. */
  total: number
}

export interface MarkChannelSeenResult {
  previous_seen_at: string | null
  last_seen_at: string
}

export interface LeftChannelResult {
  id: string
  left: true
}

export interface ChannelInput {
  name: string
  description: string
  filters: ChannelFilters
  searchTerm: string
  orderBy: ChannelOrderBy
}
