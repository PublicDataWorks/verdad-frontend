import { translations } from '@/constants/translations'
import type { Language } from '@/providers/language'
import type { SourceRecord } from '@/types/sourceAdmin'

/** Language names for a source ("Spanish, English"); unknown codes show in capitals. */
export const languageNames = (source: SourceRecord, language: Language): string => {
  const names: Record<string, string> = translations[language].sourceAdmin.languageNames
  const codes = source.languages?.length ? source.languages : source.language ? [source.language] : []
  return codes.map(code => names[code] ?? code.toUpperCase()).join(', ')
}

/** Second line under the name: "WAQI · Florida" for radio, "YouTube · Florida" for feeds. */
export const sourceSubline = (source: SourceRecord, language: Language): string => {
  const t = translations[language].sourceAdmin
  const first = source.type === 'radio' ? source.code ?? source.call_sign : t.type[source.type]
  return [first, source.location_state].filter(Boolean).join(' · ')
}
