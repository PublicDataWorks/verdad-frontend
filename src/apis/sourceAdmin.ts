import { timedRpc } from '@/lib/timedRpc'
import type {
  AddFeedSourceInput,
  AdminSettableStatus,
  SourceChange,
  SourceRecord,
  SourceStatsRow,
  SuggestStationInput
} from '@/types/sourceAdmin'

// None of these RPCs are in TELEMETRY_ARGS_ALLOWLIST on purpose: reasons and URLs must not go to PostHog.

const optional = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

const optionalList = (values: string[]): string[] | null => (values.length > 0 ? values : null)

export const fetchSourceStats = async (): Promise<SourceStatsRow[]> => {
  const { data } = await timedRpc<SourceStatsRow[] | null>('get_source_stats')
  return data ?? []
}

export const fetchSourceChanges = async (sourceId: string): Promise<SourceChange[]> => {
  const { data } = await timedRpc<SourceChange[] | null>('get_source_changes', { p_source_id: sourceId })
  return data ?? []
}

export const addFeedSource = async (input: AddFeedSourceInput): Promise<SourceRecord> => {
  const { data } = await timedRpc<SourceRecord>('admin_add_feed_source', {
    p_type: input.type,
    p_platform_id: input.platformId.trim(),
    p_display_name: input.displayName.trim(),
    p_reason: input.reason.trim(),
    p_location_state: optional(input.locationState),
    p_languages: optionalList(input.languages),
    p_homepage_url: optional(input.homepageUrl)
  })
  return data
}

export const suggestRadioStation = async (input: SuggestStationInput): Promise<SourceRecord> => {
  const { data } = await timedRpc<SourceRecord>('admin_suggest_radio_station', {
    p_display_name: input.displayName.trim(),
    p_reason: input.reason.trim(),
    p_stream_url: optional(input.streamUrl),
    p_station_id: optional(input.stationId),
    p_location_state: optional(input.locationState),
    p_languages: optionalList(input.languages),
    p_homepage_url: optional(input.homepageUrl)
  })
  return data
}

export const setSourceStatus = async (
  sourceId: string,
  status: AdminSettableStatus,
  reason: string
): Promise<SourceRecord> => {
  const { data } = await timedRpc<SourceRecord>('admin_set_source_status', {
    p_source_id: sourceId,
    p_status: status,
    p_reason: reason.trim()
  })
  return data
}
