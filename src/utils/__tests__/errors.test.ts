import { describe, expect, it } from 'vitest'
import type { ChannelErrorKey, ResolveErrorKey, SourceErrorKey } from '../errors'
import {
  getErrorMessage,
  isChannelNotFound,
  translateChannelError,
  translateResolveError,
  translateSourceError
} from '../errors'
import { RESOLVE_FALLBACK_ERROR, ResolveFeedSourceError } from '@/apis/feedSourceResolve'

describe('getErrorMessage', () => {
  it('reads the message of an Error or a plain object', () => {
    expect(getErrorMessage(new Error('boom'), 'fallback')).toBe('boom')
    expect(getErrorMessage({ message: 'No such source', code: 'P0001' }, 'fallback')).toBe('No such source')
  })

  it.each([['a string'], [null], [undefined], [{ message: '' }], [{ message: 42 }]])('falls back for %j', value => {
    expect(getErrorMessage(value, 'fallback')).toBe('fallback')
  })
})

describe('translateSourceError', () => {
  const errors: Record<SourceErrorKey, string> = {
    alreadyExists: 'ALREADY',
    reasonRequired: 'REASON',
    nameRequired: 'NAME',
    notYoutubeChannel: 'NOT_YT',
    notFeedUrl: 'NOT_FEED',
    candidateNeedsPdw: 'CANDIDATE',
    adminOnly: 'ADMIN',
    notFound: 'NOT_FOUND'
  }

  it.each([
    ['This youtube source is already in VERDAD', 'ALREADY'],
    ['This podcast source is already in VERDAD', 'ALREADY'],
    ['This station is already in VERDAD', 'ALREADY'],
    ['A reason is required', 'REASON'],
    ['A name is required', 'NAME'],
    ['Not a YouTube channel id: @foo', 'NOT_YT'],
    ['Not a feed URL: foo', 'NOT_FEED'],
    ['A suggested station starts recording only after PDW tests its stream', 'CANDIDATE'],
    ['Only admin users can manage sources', 'ADMIN'],
    ['Only admin users can see source stats', 'ADMIN'],
    ['No such source', 'NOT_FOUND']
  ])('maps "%s"', (message, expected) => {
    expect(translateSourceError(message, errors)).toBe(expected)
  })

  it('passes an unknown message through', () => {
    expect(translateSourceError('Something odd', errors)).toBe('Something odd')
  })
})

describe('translateResolveError', () => {
  const errors: Record<ResolveErrorKey, string> = {
    resolveInvalidUrl: 'invalid',
    resolveBlockedUrl: 'blocked',
    resolveNotFound: 'not found',
    resolveUpstream: 'upstream',
    signedOut: 'signed out',
    adminOnly: 'admins only'
  }

  it.each([
    ['invalid_url', 400, 'invalid'],
    ['blocked_url', 400, 'blocked'],
    ['not_found', 422, 'not found'],
    ['upstream_error', 502, 'upstream']
  ] as const)('maps the %s code to translated copy', (code, status, expected) => {
    expect(translateResolveError(new ResolveFeedSourceError('English text', code, status), errors, 'fallback')).toBe(
      expected
    )
  })

  it('maps 401 and 403 by status', () => {
    expect(translateResolveError(new ResolveFeedSourceError('Invalid token', null, 401), errors, 'fallback')).toBe(
      'signed out'
    )
    expect(translateResolveError(new ResolveFeedSourceError('Only admins', null, 403), errors, 'fallback')).toBe(
      'admins only'
    )
  })

  it('falls back to the server message, then to the given copy', () => {
    expect(translateResolveError(new ResolveFeedSourceError('Server said no', null, 500), errors, 'fallback')).toBe(
      'Server said no'
    )
    expect(translateResolveError(new ResolveFeedSourceError(RESOLVE_FALLBACK_ERROR), errors, 'fallback')).toBe(
      'fallback'
    )
    expect(translateResolveError(new Error('Plain error'), errors, 'fallback')).toBe('Plain error')
    expect(translateResolveError(null, errors, 'fallback')).toBe('fallback')
  })
})

describe('translateChannelError', () => {
  const errors: Record<ChannelErrorKey, string> = {
    noAccount: 'NO_ACCOUNT',
    alreadyMember: 'ALREADY',
    ownerSelf: 'OWNER_SELF',
    limit: 'LIMIT',
    memberLimit: 'MEMBER_LIMIT',
    invalidFilters: 'FILTERS',
    adminOnly: 'ADMIN',
    notFound: 'NOT_FOUND',
    ownerOnly: 'OWNER_ONLY',
    notMember: 'NOT_MEMBER',
    nameLength: 'NAME',
    descriptionLength: 'DESCRIPTION',
    searchTooLong: 'SEARCH',
    invalidSettings: 'SETTINGS',
    generic: 'GENERIC'
  }

  it.each([
    ['No VERDAD account uses that email', 'NO_ACCOUNT'],
    ['That person is already in this channel', 'ALREADY'],
    ['You already own this channel', 'OWNER_SELF'],
    ['You have reached the limit of 50 channels', 'LIMIT'],
    ['This channel has reached the limit of 50 members', 'MEMBER_LIMIT'],
    ['Invalid channel filters', 'FILTERS'],
    ['Only admin users can use channels', 'ADMIN'],
    ['Only logged-in users can call this function', 'ADMIN'],
    ['Channel not found', 'NOT_FOUND'],
    ['Only the channel owner can do this', 'OWNER_ONLY'],
    ['That person is not in this channel', 'NOT_MEMBER'],
    ['A channel name must be 1 to 80 characters', 'NAME'],
    ['A channel description must be at most 500 characters', 'DESCRIPTION'],
    ['A channel search term must be at most 200 characters', 'SEARCH'],
    ['Invalid channel order', 'SETTINGS'],
    ['Invalid digest frequency', 'SETTINGS'],
    ['Invalid digest weekday', 'SETTINGS'],
    ['Invalid digest content', 'SETTINGS'],
    ['invalid input syntax for type uuid: "x"', 'GENERIC']
  ])('%s -> %s', (message, expected) => {
    expect(translateChannelError({ message, code: 'P0001' }, errors)).toBe(expected)
  })

  it('gives the generic text for something that is not an error', () => {
    expect(translateChannelError(undefined, errors)).toBe('GENERIC')
  })
})

describe('isChannelNotFound', () => {
  it('is true only for the not-found message', () => {
    expect(isChannelNotFound({ message: 'Channel not found' })).toBe(true)
    expect(isChannelNotFound(new Error('Only admin users can use channels'))).toBe(false)
    expect(isChannelNotFound(null)).toBe(false)
  })
})
