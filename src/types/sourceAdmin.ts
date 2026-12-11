// Types for the source admin page (VER-529). Shapes follow the backend SQL on `claude/ver-527-source-stats`
// (get_source_stats) and `claude/ver-529-feed-admin-rpcs` (admin_* RPCs, get_source_changes) and the
// `POST /api/feed-sources/resolve` endpoint of the backend server. Nothing validates them at runtime.

import type { SourceType } from './source'

export type FeedSourceType = Exclude<SourceType, 'radio'>
export type SourceStatus = 'candidate' | 'probation' | 'active' | 'paused' | 'retired'
export type AdminSettableStatus = 'active' | 'paused' | 'retired'

export const SOURCE_STATUSES: readonly SourceStatus[] = ['active', 'probation', 'candidate', 'paused', 'retired']
/** Daily audio cap `admin_add_feed_source` gives every new YouTube channel or podcast. Only PDW can raise it. */
export const FEED_DEFAULT_CAP_HOURS = 4
/** ISO 639-1 codes an admin can pick for a source. */
export const SOURCE_LANGUAGES = ['es', 'ar', 'en'] as const
export type SourceLanguage = (typeof SOURCE_LANGUAGES)[number]

/** `to_jsonb(sources.*) - 'metadata'` */
export interface SourceRecord {
  id: string
  type: SourceType
  code: string | null
  external_id: string
  display_name: string
  status: SourceStatus
  status_reason: string | null
  /** ISO 639-1 codes */
  languages: string[] | null
  /** Legacy single value; prefer `languages` */
  language: string | null
  location_state: string | null
  market: string | null
  homepage_url: string | null
  /** Stream URL (radio), channel id (YouTube) or feed URL (podcast) */
  platform_id: string | null
  stream_url: string | null
  call_sign: string | null
  frequency: number | null
  band: 'AM' | 'FM' | null
  /** User uuid stored as text */
  added_by: string | null
  added_reason: string | null
  enabled: boolean
  last_error: string | null
  created_at: string
  updated_at: string
}

/** One entry of `get_source_stats()` */
export interface SourceStatsRow {
  source: SourceRecord
  /** Feeds only */
  max_hours_per_day: number | null
  recordings_7d: number
  recordings_30d: number
  audio_hours_7d: number
  audio_hours_30d: number
  clips_7d: number
  clips_30d: number
  public_clips_7d: number
  public_clips_30d: number
  /** Null means nothing recorded in 30 days */
  last_recording_at: string | null
  /** Feeds only: last successful check */
  last_success_at: string | null
  consecutive_failures: number
  /** Enabled radio station with no recording in 24 hours */
  stopped: boolean
}

/** One entry of `get_source_changes(p_source_id)`, newest first */
export interface SourceChange {
  id: string
  source_id: string
  changed_at: string
  /** Null when PDW changed it with the service role */
  changed_by: string | null
  action: 'added' | 'suggested' | 'status'
  reason: string
  old_status: SourceStatus | null
  new_status: SourceStatus | null
}

export interface ResolvedFeedItem {
  title: string | null
  published_at: string | null
  duration_seconds: number | null
}

/** 200 body of `POST ${VITE_BASE_URL}/api/feed-sources/resolve` */
export interface ResolvedFeedSource {
  type: FeedSourceType
  /** UC... channel id or the feed URL */
  platform_id: string
  /** Null when the page or feed has no usable title */
  display_name: string | null
  homepage_url: string | null
  /** ISO 639-1 guess */
  language: string | null
  /** Average new audio per day; always null for YouTube (its feed carries no durations) */
  expected_hours_per_day: number | null
  /** New items per day; null with fewer than two dated items */
  items_per_day: number | null
  recent_items: ResolvedFeedItem[]
}

export interface AddFeedSourceInput {
  type: FeedSourceType
  platformId: string
  displayName: string
  reason: string
  locationState: string | null
  languages: string[]
  homepageUrl: string | null
}

export interface SuggestStationInput {
  displayName: string
  reason: string
  /** "KABA - 90.3 FM" */
  stationId: string | null
  streamUrl: string | null
  locationState: string | null
  languages: string[]
  homepageUrl: string | null
}
