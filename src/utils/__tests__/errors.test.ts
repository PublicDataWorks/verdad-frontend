import { describe, expect, it } from 'vitest'
import type { ResolveErrorKey, SourceErrorKey } from '../errors'
import { getErrorMessage, translateResolveError, translateSourceError } from '../errors'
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
