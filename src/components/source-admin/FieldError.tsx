interface FieldErrorProps {
  id: string
  message: string | undefined
}

/** Error text under a field, linked from the field with `aria-describedby`. */
const FieldError = ({ id, message }: FieldErrorProps) =>
  message ? (
    <p id={id} role='alert' className='text-sm text-red-700 dark:text-red-400'>
      {message}
    </p>
  ) : null

export default FieldError
