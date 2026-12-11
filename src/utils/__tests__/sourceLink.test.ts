import { describe, expect, it } from 'vitest'
import { getLinkBack, safeExternalUrl } from '../sourceLink'
import type { SnippetSource } from '@/types/source'

// Built at runtime so the no-script-url lint rule does not flag the test data.
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':')

const source = (overrides: Partial<SnippetSource> = {}): SnippetSource => ({
  snippet_id: 's1',
  source_type: 'youtube',
  source_name: 'Voz Media',
  source_code: 'VOZMEDIA',
  original_url: 'https://www.youtube.com/watch?v=abc&t=754',
  original_offset_seconds: 754,
  item_title: 'Entrevista',
  published_at: '2026-12-03T14:05:00Z',
  ...overrides
})

describe('safeExternalUrl', () => {
  it.each(['http://example.com/ep/1', 'https://www.youtube.com/watch?v=abc&t=10'])('keeps %s', url => {
    expect(safeExternalUrl(url)).toBe(url)
  })

  it.each([
    SCRIPT_URL,
    'data:text/html,<script>alert(1)</script>',
    '/relative/path',
    'not a url',
    'ftp://example.com/file',
    '',
    null,
    undefined
  ])('rejects %s', url => {
    expect(safeExternalUrl(url)).toBeNull()
  })
})

describe('getLinkBack', () => {
  it('returns null for radio and for an unknown source', () => {
    expect(getLinkBack(source({ source_type: 'radio', original_url: null, original_offset_seconds: null }))).toBeNull()
    expect(getLinkBack(undefined)).toBeNull()
  })

  it('returns the YouTube link with the offset label', () => {
    expect(getLinkBack(source())).toEqual({
      kind: 'youtube',
      href: 'https://www.youtube.com/watch?v=abc&t=754',
      offsetLabel: '12:34'
    })
  })

  it('returns a YouTube link without an offset label when the offset is unknown', () => {
    expect(getLinkBack(source({ original_offset_seconds: null }))?.offsetLabel).toBeNull()
  })

  it('returns a podcast link, or only the offset when there is no URL', () => {
    expect(
      getLinkBack(
        source({ source_type: 'podcast', original_url: 'https://pod.example/ep', original_offset_seconds: 2467 })
      )
    ).toEqual({ kind: 'podcast', href: 'https://pod.example/ep', offsetLabel: '41:07' })
    expect(getLinkBack(source({ source_type: 'podcast', original_url: null, original_offset_seconds: 2467 }))).toEqual({
      kind: 'podcast',
      href: null,
      offsetLabel: '41:07'
    })
  })

  it('drops an unsafe URL but keeps the rest', () => {
    expect(getLinkBack(source({ source_type: 'podcast', original_url: SCRIPT_URL }))).toEqual({
      kind: 'podcast',
      href: null,
      offsetLabel: '12:34'
    })
  })
})
