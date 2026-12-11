import { Input } from '@/components/ui/input'
import { useFilters } from '@/hooks/useFilterOptions'
import type { Language } from '@/providers/language'

interface StateInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  language: Language
  required?: boolean
  invalid?: boolean
  describedBy?: string
}

/** Free text with the states already in VERDAD as suggestions, so new sources use the same spelling. */
const StateInput = ({
  id,
  value,
  onChange,
  language,
  required = false,
  invalid = false,
  describedBy
}: StateInputProps) => {
  const { data } = useFilters(language)
  const listId = `${id}-options`
  return (
    <>
      <Input
        id={id}
        list={listId}
        value={value}
        onChange={event => onChange(event.target.value)}
        required={required}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete='off'
      />
      <datalist id={listId}>
        {(data?.states ?? []).map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </datalist>
    </>
  )
}

export default StateInput
