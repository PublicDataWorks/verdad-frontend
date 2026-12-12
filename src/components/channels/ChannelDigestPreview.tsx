import { translations } from '@/constants/translations'
import { useLanguage } from '@/providers/language'
import type { ChannelDigest } from '@/utils/channelDigest'
import type { Snippet } from '@/types/snippet'

const formatDate = (iso: string, locale: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(locale, { month: 'short', day: 'numeric' })
}

const DigestItem = ({ snippet, locale }: { snippet: Snippet; locale: string }) => (
  <li className='grid'>
    <span className='font-medium'>{snippet.title}</span>
    <span className='text-xs text-zinc-500'>
      {[snippet.audio_file?.radio_station_name, formatDate(snippet.recorded_at, locale)].filter(Boolean).join(' · ')}
    </span>
  </li>
)

/** An email-like render of a digest. Light "paper" in both themes, like an email client would show it. */
const ChannelDigestPreview = ({ digest, frequency }: { digest: ChannelDigest; frequency: 'daily' | 'weekly' }) => {
  const { language } = useLanguage()
  const t = translations[language].channels.digest
  const locale = language === 'spanish' ? 'es' : 'en'
  const period = frequency === 'daily' ? t.periodDaily : t.periodWeekly

  return (
    <div className='grid gap-3 rounded-md border bg-white p-4 text-sm text-zinc-900 dark:border-zinc-700'>
      <p className='border-b pb-2'>
        <span className='font-semibold'>{t.subjectLabel}</span> {digest.subject}
      </p>
      {digest.isEmpty ? (
        <p className='text-zinc-600'>{t.empty}</p>
      ) : (
        <>
          {digest.starred.length > 0 && (
            <div className='grid gap-1'>
              <p className='text-xs font-semibold uppercase tracking-wide text-zinc-600'>{t.sectionStarred}</p>
              <ul className='grid gap-1.5'>
                {digest.starred.map(snippet => (
                  <DigestItem key={snippet.id} snippet={snippet} locale={locale} />
                ))}
              </ul>
            </div>
          )}
          {digest.fresh.length > 0 && (
            <div className='grid gap-1'>
              <p className='text-xs font-semibold uppercase tracking-wide text-zinc-600'>{t.sectionNew(period)}</p>
              <ul className='grid gap-1.5'>
                {digest.fresh.map(snippet => (
                  <DigestItem key={snippet.id} snippet={snippet} locale={locale} />
                ))}
              </ul>
              {digest.moreCount > 0 && <p className='text-xs text-zinc-600'>{t.more(digest.moreCount)}</p>}
            </div>
          )}
          <span className='w-fit rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white'>{t.open}</span>
        </>
      )}
    </div>
  )
}

export default ChannelDigestPreview
