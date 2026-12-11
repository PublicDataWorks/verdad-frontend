import type { ButtonProps } from '@/components/ui/button'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * The main action of the admin page and its dialogs. The shadcn `default` variant here is a near-white button with
 * light text (it is themed for the header), so it is unreadable on a white page; the app's other primary actions
 * (login, onboarding) use the same blue.
 */
const PrimaryButton = ({ className, ...props }: ButtonProps) => (
  <Button
    className={cn(
      'bg-blue-600 text-white hover:bg-blue-700 hover:text-white dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500',
      className
    )}
    {...props}
  />
)

export default PrimaryButton
