import RoundedToggleButton from '@/components/RoundedToggleButton'
import { translations } from '@/constants/translations'
import type { Language } from '@/providers/language'
import { SOURCE_LANGUAGES } from '@/types/sourceAdmin'

interface LanguagePickerProps {
  id: string
  label: string
  value: string[]
  onChange: (languages: string[]) => void
  language: Language
  describedBy?: string
}

/** Toggle chips for the languages a source can have (es, ar, en). */
const LanguagePicker = ({ id, label, value, onChange, language, describedBy }: LanguagePickerProps) => {
  const names = translations[language].sourceAdmin.languageNames
  const toggle = (code: string) =>
    onChange(value.includes(code) ? value.filter(entry => entry !== code) : [...value, code])

  return (
    <div id={id} role='group' aria-label={label} aria-describedby={describedBy} className='flex flex-wrap gap-2'>
      {SOURCE_LANGUAGES.map(code => (
        <RoundedToggleButton
          key={code}
          label={names[code]}
          isActive={value.includes(code)}
          onClick={() => toggle(code)}
        />
      ))}
    </div>
  )
}

export default LanguagePicker
