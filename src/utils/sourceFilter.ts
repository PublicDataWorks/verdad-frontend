import type { SourceType } from '@/types/source'

/**
 * Sent as the only source code when the selected types have no sources at all. An empty `sources` list means
 * "no filter" in `get_snippets`, so this value (which matches no code) makes the result empty instead.
 */
export const NO_SOURCE_SENTINEL = '__none__'

export interface TypedSourceOption {
  value: string
  type?: SourceType
}

/** Options from an older backend have no `type`; every source there is radio. */
export const sourceTypeOf = (option: TypedSourceOption): SourceType => option.type ?? 'radio'

/**
 * Turns the selected sources and source types into the source codes sent to the RPCs.
 * - no types: the selected sources unchanged;
 * - types, none of the selected sources belong to them: every code of those types;
 * - types and matching selected sources: only the selected sources of those types;
 * - types with no codes at all: `[NO_SOURCE_SENTINEL]`.
 */
export function resolveSourceCodes(
  selectedSources: string[],
  selectedTypes: SourceType[],
  options: TypedSourceOption[]
): string[] {
  if (selectedTypes.length === 0) return selectedSources

  const typeSet = new Set(selectedTypes)
  const codesOfTypes = [...new Set(options.filter(o => typeSet.has(sourceTypeOf(o))).map(o => o.value))]
  if (codesOfTypes.length === 0) return [NO_SOURCE_SENTINEL]

  const allowed = new Set(codesOfTypes)
  const picked = [...new Set(selectedSources.filter(code => allowed.has(code)))]
  return picked.length > 0 ? picked : codesOfTypes
}
