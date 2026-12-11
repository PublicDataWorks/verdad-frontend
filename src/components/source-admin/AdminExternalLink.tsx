import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { translations } from '@/constants/translations'
import type { Language } from '@/providers/language'
import { safeExternalUrl } from '@/utils/sourceAdmin'

interface AdminExternalLinkProps {
  href: string | null | undefined
  language: Language
  children: ReactNode
  className?: string
}

/** A link that opens in a new tab, only for http(s) URLs; renders nothing otherwise. */
const AdminExternalLink = ({ href, language, children, className }: AdminExternalLinkProps) => {
  const safe = safeExternalUrl(href)
  if (!safe) return null
  return (
    <a
      href={safe}
      target='_blank'
      rel='noopener noreferrer'
      className={cn(
        'inline-flex items-center gap-1 text-sm text-blue-700 hover:underline dark:text-blue-400',
        className
      )}
      onClick={event => event.stopPropagation()}
    >
      {children}
      <ExternalLink className='h-3.5 w-3.5' aria-hidden />
      <span className='sr-only'>({translations[language].sourceAdmin.opensInNewTab})</span>
    </a>
  )
}

export default AdminExternalLink
