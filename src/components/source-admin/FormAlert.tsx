import { AlertCircle } from 'lucide-react'

/** An error above a dialog's buttons, announced to screen readers. */
const FormAlert = ({ message }: { message: string | null }) =>
  message ? (
    <div
      role='alert'
      className='flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300'
    >
      <AlertCircle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
      <span>{message}</span>
    </div>
  ) : null

export default FormAlert
