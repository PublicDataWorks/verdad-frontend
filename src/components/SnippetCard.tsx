import React, { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import { ThumbsUp, ThumbsDown, Star } from 'lucide-react'
import { isNil } from 'lodash'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import LabelButton from './LabelButton'
import LiveblocksComments from './LiveblocksComments'
import AddLabelButton from './AddLabelButton'
import ShareButton from './ShareButton'
import SnippetVisibilityToggle from './ui/hide-button'
import { translations } from '@/constants/translations'

import type { Snippet, Label, LikeStatus } from '@/types/snippet'
import type { SnippetSource } from '@/types/source'
import { useLikeSnippet } from '@/hooks/useSnippetActions'
import { useLanguage } from '@/providers/language'
import { useIsAdmin } from '@/hooks/usePermission'

import { getSnippetSubtitle } from '@/utils/getSnippetSubtitle'
import { getLocalStorageItem, setLocalStorageItem } from '@/lib/storage'
import { starSnippet } from '@/apis/snippet'

import { SnippetAudioPlayer } from './SnippetAudioPlayer'
import { highlightText } from '@/utils/highlightText'
import { SourceBadge } from './SourceBadge'
import SourceLinkBack from './SourceLinkBack'

interface SnippetCardProps {
  snippet: Snippet
  searchTerm?: string
  onSnippetClick: (event: React.MouseEvent, id: string) => void
  /** Where the clip came from; undefined while loading, on error or when unknown (radio-style subtitle). */
  source?: SnippetSource
  /** Called after the server confirms a star or un-star, with the new state (channel page refreshes its section). */
  onStarChange?: (starred: boolean) => void
  /** A line under the card's subtitle, for example "Starred by Ana, Luis". */
  footerNote?: ReactNode
  /** Shows a "New" pill next to the title (channel page, recorded since my last visit). */
  isNew?: boolean
}

const SnippetCard: React.FC<SnippetCardProps> = ({
  snippet,
  searchTerm = '',
  onSnippetClick,
  source,
  onStarChange,
  footerNote,
  isNew = false
}) => {
  const { language } = useLanguage()
  const t = translations[language]

  const { data: isAdmin } = useIsAdmin()

  const [labels, setLabels] = useState<Label[]>(snippet?.labels || [])
  const [currentLikeStatus, setCurrentLikeStatus] = useState<LikeStatus | null>(() => snippet?.user_like_status ?? null)
  const [counts, setCounts] = useState({
    likeCount: snippet?.like_count || 0,
    dislikeCount: snippet?.dislike_count || 0
  })

  const [isStarred, setIsStarred] = useState<boolean>(() => {
    const localStarred = getLocalStorageItem<boolean>(`starred_${snippet.id}`)
    return localStarred !== null ? localStarred : snippet?.starred_by_user || false
  })
  const [isStarHovered, setIsStarHovered] = useState<boolean>(false)

  const likeSnippetMutation = useLikeSnippet()

  const isHidden = snippet.hidden

  const getStarIcon = () => {
    const starClasses = 'h-6 w-6 min-w-[24px]'
    if (isStarred) return <Star className={starClasses} fill='gold' stroke='gold' />
    if (isStarHovered) return <Star className={starClasses} fill='lightgray' />
    return <Star className={starClasses} />
  }

  const handleStarClick = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const newStarred = !isStarred
    setIsStarred(newStarred)

    try {
      const {
        data: { snippet_starred: serverStarred }
      } = await starSnippet(snippet.id)

      if (serverStarred !== newStarred) {
        setIsStarred(serverStarred)
        setLocalStorageItem(`starred_${snippet.id}`, serverStarred)
      }
      onStarChange?.(serverStarred)
    } catch (error) {
      setIsStarred(!newStarred)
      setLocalStorageItem(`starred_${snippet.id}`, !newStarred)
    }
  }

  const handleLikeClick = async (e: React.MouseEvent, newLikeStatus: 1 | -1) => {
    e.stopPropagation()

    try {
      const likeStatus =
        isNil(currentLikeStatus) || currentLikeStatus === 0
          ? newLikeStatus
          : currentLikeStatus === newLikeStatus
            ? 0
            : newLikeStatus

      setCurrentLikeStatus(likeStatus)

      const response = await likeSnippetMutation.mutateAsync({
        snippetId: snippet.id,
        likeStatus
      })

      setCounts({
        likeCount: response.like_count,
        dislikeCount: response.dislike_count
      })
    } catch (error) {
      setCurrentLikeStatus(snippet.user_like_status ?? null)
      setCounts({
        likeCount: snippet.like_count || 0,
        dislikeCount: snippet.dislike_count || 0
      })
    }
  }

  const handleLabelAdded = (newLabels: Label[] | ((prevLabels: Label[]) => Label[])) => {
    setLabels(newLabels)
  }

  const handleLabelDeleted = (labelId: string) => {
    setLabels(prevLabels => prevLabels.filter(l => l.id !== labelId))
  }

  useEffect(() => {
    setLocalStorageItem(`starred_${snippet.id}`, isStarred)
  }, [isStarred, snippet.id])

  useEffect(() => {
    setCurrentLikeStatus(snippet.user_like_status ?? null)
  }, [snippet.user_like_status])

  useEffect(() => {
    setLabels(snippet.labels || [])
  }, [snippet.labels])

  useEffect(() => {
    setCounts({
      likeCount: snippet.like_count || 0,
      dislikeCount: snippet.dislike_count || 0
    })
  }, [snippet.like_count, snippet.dislike_count])

  return (
    <div
      className={`mt-2 rounded-lg border bg-background-gray-lightest p-6 ${isHidden ? 'opacity-50' : ''} cursor-pointer border-2 border-transparent transition-all duration-700 ease-in-out hover:border-blue-600`}
      onClick={e => onSnippetClick(e, snippet?.id)}
    >
      <div className='mb-2 flex items-start justify-between'>
        <h3 className='cursor-pointer text-lg font-medium'>
          {isNew && (
            <span className='mr-2 inline-flex items-center rounded-full bg-blue-600 px-2 py-0.5 align-middle text-xs font-semibold text-white'>
              {t.channels.newPill}
            </span>
          )}
          {highlightText(snippet?.title, searchTerm)}
        </h3>
        <div className='flex space-x-2' onClick={e => e.stopPropagation()}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <ShareButton snippetId={snippet?.id} />
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t.tooltips.share}</p>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  variant='ghost'
                  onMouseEnter={() => setIsStarHovered(true)}
                  onMouseLeave={() => setIsStarHovered(false)}
                  onClick={handleStarClick}
                >
                  {getStarIcon()}
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isStarred ? t.tooltips.removeFavorite : t.tooltips.addFavorite}</p>
            </TooltipContent>
          </Tooltip>

          {isAdmin && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <SnippetVisibilityToggle isHidden={isHidden} snippetId={snippet?.id} />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isHidden ? t.tooltips.showSnippet : t.tooltips.hideSnippet}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      <div className='mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400'>
        {source && <SourceBadge type={source.source_type} language={language} />}
        <span>{getSnippetSubtitle(snippet, language, source)}</span>
        <SourceLinkBack source={source} language={language} variant='inline' />
      </div>
      {footerNote && <div className='-mt-2 mb-4 text-xs text-muted-foreground'>{footerNote}</div>}
      <p className='mb-4'>{highlightText(snippet?.summary, searchTerm)}</p>
      <SnippetAudioPlayer path={snippet?.file_path} initialStartTime={snippet?.start_time || '0'} />
      <div className='mb-4 flex items-center gap-2'>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button
                variant='outline'
                size='sm'
                onClick={e => handleLikeClick(e, 1)}
                className={`flex items-center gap-4 ${
                  currentLikeStatus === 1 ? 'bg-green-200 text-background-gray-darkest hover:bg-green-300' : ''
                }`}
              >
                <ThumbsUp className='h-4 w-4' />
                <span className=''>{counts.likeCount}</span>
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t.tooltips.misinfo}</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button
                variant='outline'
                size='sm'
                onClick={e => handleLikeClick(e, -1)}
                className={`flex items-center gap-4 ${currentLikeStatus === -1 ? 'bg-red-200 text-background-gray-darkest hover:bg-red-300' : ''}`}
              >
                <ThumbsDown className='h-4 w-4' />
                <span>{counts.dislikeCount}</span>
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t.tooltips.notMisinfo}</p>
          </TooltipContent>
        </Tooltip>
      </div>
      <div className='flex justify-between'>
        <div className='flex flex-wrap items-baseline gap-2'>
          {labels.map((label, index) => (
            <LabelButton
              key={`${snippet?.id}-${label?.id}-${index}`}
              label={label}
              snippetId={snippet?.id}
              onLabelDeleted={handleLabelDeleted}
            />
          ))}
          <AddLabelButton snippetId={snippet?.id} onLabelAdded={handleLabelAdded} />
        </div>
      </div>
      <LiveblocksComments snippetId={snippet?.id} showFullComments />
    </div>
  )
}

export default SnippetCard
