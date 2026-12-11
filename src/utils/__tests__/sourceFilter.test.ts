import { describe, expect, it } from 'vitest'
import { NO_SOURCE_SENTINEL, resolveSourceCodes, sourceTypeOf } from '../sourceFilter'
import type { TypedSourceOption } from '../sourceFilter'

const options: TypedSourceOption[] = [
  { value: 'WAQI', type: 'radio' },
  { value: 'WWFE' }, // Old backend: no type, counts as radio
  { value: 'VOZMEDIA', type: 'youtube' },
  { value: 'OTROYT', type: 'youtube' },
  { value: 'ELHILO', type: 'podcast' }
]

describe('sourceTypeOf', () => {
  it('treats an option without a type as radio', () => {
    expect(sourceTypeOf({ value: 'WWFE' })).toBe('radio')
    expect(sourceTypeOf({ value: 'X', type: 'podcast' })).toBe('podcast')
  })
})

describe('resolveSourceCodes', () => {
  it('returns the selected sources unchanged when no type is selected', () => {
    expect(resolveSourceCodes(['WAQI', 'ELHILO'], [], options)).toEqual(['WAQI', 'ELHILO'])
    expect(resolveSourceCodes([], [], options)).toEqual([])
  })

  it('returns every code of the selected types when no selected source belongs to them', () => {
    expect(resolveSourceCodes([], ['youtube', 'podcast'], options)).toEqual(['VOZMEDIA', 'OTROYT', 'ELHILO'])
    expect(resolveSourceCodes(['WAQI'], ['youtube'], options)).toEqual(['VOZMEDIA', 'OTROYT'])
  })

  it('keeps only the selected sources that belong to the selected types', () => {
    expect(resolveSourceCodes(['WAQI', 'VOZMEDIA'], ['youtube'], options)).toEqual(['VOZMEDIA'])
  })

  it('counts an option without a type as radio', () => {
    expect(resolveSourceCodes([], ['radio'], options)).toEqual(['WAQI', 'WWFE'])
  })

  it('sends the sentinel when the selected types have no codes at all', () => {
    expect(resolveSourceCodes([], ['podcast'], [{ value: 'WAQI', type: 'radio' }])).toEqual([NO_SOURCE_SENTINEL])
    expect(resolveSourceCodes(['WAQI'], ['youtube'], [])).toEqual([NO_SOURCE_SENTINEL])
  })

  it('returns no duplicates', () => {
    const dupes: TypedSourceOption[] = [...options, { value: 'VOZMEDIA', type: 'youtube' }]
    expect(resolveSourceCodes([], ['youtube'], dupes)).toEqual(['VOZMEDIA', 'OTROYT'])
    expect(resolveSourceCodes(['VOZMEDIA', 'VOZMEDIA'], ['youtube'], dupes)).toEqual(['VOZMEDIA'])
  })
})
