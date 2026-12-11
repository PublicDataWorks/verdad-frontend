import { describe, expect, it } from 'vitest'
import type { SourceErrorKey } from '../errors'
import { getErrorMessage, translateSourceError } from '../errors'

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
