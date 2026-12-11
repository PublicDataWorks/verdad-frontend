import { beforeEach, describe, expect, it } from 'vitest'
import {
  channelPrevSeenKey,
  channelScrollKey,
  lastChannelId,
  lastFiltersUrl,
  LAST_FILTERS_URL_KEY,
  rememberChannelId,
  rememberFiltersUrl
} from '../channelNav'

beforeEach(() => {
  sessionStorage.clear()
})

describe('filters URL memory', () => {
  it('defaults to /search', () => {
    expect(lastFiltersUrl()).toBe('/search')
  })

  it('keeps the search URL without the channel param', () => {
    rememberFiltersUrl('/search', '?states=Texas&channel=c1')
    expect(lastFiltersUrl()).toBe('/search?states=Texas')
    rememberFiltersUrl('/search', '?channel=c1')
    expect(lastFiltersUrl()).toBe('/search')
  })

  it('ignores other paths and distrusts a stored URL that is not a search URL', () => {
    rememberFiltersUrl('/channels', '?states=Texas')
    expect(lastFiltersUrl()).toBe('/search')
    sessionStorage.setItem(LAST_FILTERS_URL_KEY, 'https://example.com/search')
    expect(lastFiltersUrl()).toBe('/search')
  })
})

describe('channel memory', () => {
  it('stores and clears the last channel id', () => {
    expect(lastChannelId()).toBeNull()
    rememberChannelId('c1')
    expect(lastChannelId()).toBe('c1')
    rememberChannelId(null)
    expect(lastChannelId()).toBeNull()
  })

  it('has a scroll key per channel', () => {
    expect(channelScrollKey('c1')).toBe('channelScrollPosition:c1')
    expect(channelPrevSeenKey('c1')).toBe('channelPreviousSeenAt:c1')
  })
})
