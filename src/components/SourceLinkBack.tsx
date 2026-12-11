import { ExternalLink } from 'lucide-react'
import { format } from 'date-fns-tz'
import { Button } from '@/components/ui/button'
import { translations } from '@/constants/translations'
import type { Language } from '@/providers/language'
import type { SnippetSource } from '@/types/source'
import { getLinkBack } from '@/utils/sourceLink'
import type { LinkBack } from '@/utils/sourceLink'

interface SourceLinkBackProps {
  source: SnippetSource | undefined
  language: Language
  variant?: 'row' | 'inline'
}

type Translations = (typeof translations)[Language]

const linkText = (linkBack: LinkBack, t: Translations) => {
  if (linkBack.kind === 'podcast') return t.sources.openEpisode
  return linkBack.offsetLabel ? t.sources.watchOnYoutubeAt(linkBack.offsetLabel) : t.sources.watchOnYoutube
}

const formatDate = (iso: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : format(date, 'MMM d, yyyy')
}

const titleLine = (source: SnippetSource, t: Translations) => {
  if (!source.item_title) return null
  const title =
    source.source_type === 'podcast' ? t.sources.fromEpisode(source.item_title) : t.sources.fromVideo(source.item_title)
  const published = source.published_at ? formatDate(source.published_at) : null
  return published ? `${title} (${t.sources.publishedOn(published)})` : title
}

function NewTabHint({ t }: { t: Translations }) {
  return <span className='sr-only'>({t.sources.opensInNewTab})</span>
}

function NewTabIcon() {
  return <ExternalLink aria-hidden className='h-3.5 w-3.5 shrink-0' />
}

/**
 * Link from a YouTube or podcast clip back to the original video or episode. Renders nothing for radio, for an
 * unknown source, and (inline) when there is no safe link. The YouTube time is part of the link text; podcast
 * pages cannot deep-link, so their time is plain text.
 */
export default function SourceLinkBack({ source, language, variant = 'row' }: SourceLinkBackProps) {
  const linkBack = getLinkBack(source)
  if (!source || !linkBack) return null

  const t = translations[language]
  const podcastOffset = linkBack.kind === 'podcast' ? linkBack.offsetLabel : null

  if (variant === 'inline') {
    if (!linkBack.href) return null
    return (
      // Keeps a click on the link from also opening the card.
      <span className='inline-flex items-center gap-1' onClick={e => e.stopPropagation()}>
        <a
          href={linkBack.href}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1 text-text-blue hover:underline'
        >
          {linkText(linkBack, t)}
          <NewTabIcon />
          <NewTabHint t={t} />
        </a>
        {podcastOffset && <span>· {t.sources.clipStartsAt(podcastOffset)}</span>}
      </span>
    )
  }

  const title = titleLine(source, t)
  if (!title && !linkBack.href && !podcastOffset) return null

  return (
    <div className='mt-2 space-y-2 rounded-md border bg-muted/40 px-3 py-2 text-sm'>
      {title && <p>{title}</p>}
      {(linkBack.href || podcastOffset) && (
        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          {linkBack.href && (
            <Button variant='outline' size='sm' asChild>
              <a href={linkBack.href} target='_blank' rel='noopener noreferrer' className='gap-1.5'>
                <NewTabIcon />
                {linkText(linkBack, t)}
                <NewTabHint t={t} />
              </a>
            </Button>
          )}
          {podcastOffset && (
            <span className='text-muted-foreground'>{t.sources.clipStartsAtSentence(podcastOffset)}</span>
          )}
        </div>
      )}
    </div>
  )
}
