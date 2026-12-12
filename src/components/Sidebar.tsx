import { X } from 'lucide-react'
import CountUp from 'react-countup'

import { Button } from '@/components/ui/button'
import { MultiSelect } from '@/components/ui/multi-select'
import RoundedToggleButton from './RoundedToggleButton'
import PoliticalSpectrumSlider from '@/components/ui/political-spectrum-slider'
import { useSidebar } from '@/providers/sidebar'
import { useLanguage } from '@/providers/language'
import { translations } from '@/constants/translations'
import { useFilters } from '@/hooks/useFilterOptions'
import useSnippetFilters from '@/hooks/useSnippetFilters'
import type { PoliticalSpectrum, SnippetFilters } from '@/hooks/useSnippetFilters'
import { useSnippets } from '@/hooks/useSnippets'
import { useEffect, useRef } from 'react'
import { PAGE_SIZE } from '@/constants'
import { useResolvedFilters } from '@/hooks/useResolvedFilters'
import { SOURCE_TYPES } from '@/types/source'
import type { SourceType } from '@/types/source'
import { sourceTypeOf } from '@/utils/sourceFilter'
import { SOURCE_TYPE_ICONS, SourceTypeIcon } from './SourceBadge'
import SidebarModeToggle from './channels/SidebarModeToggle'
import SaveChannelButton from './channels/SaveChannelButton'
import ChannelEditBanner from './channels/ChannelEditBanner'
import { useChannel } from '@/hooks/useChannels'
import { useIsAdmin } from '@/hooks/usePermission'

export default function Sidebar() {
  const { setShowSidebar } = useSidebar()
  const { filters, setFilter, setFilters, clearAll, isEmpty } = useSnippetFilters()

  const {
    languages: selectedLanguages,
    states: selectedStates,
    sources: selectedSources,
    sourceTypes: selectedSourceTypes,
    labeledBy: selectedLabeledBy,
    starredBy: selectedStarredBy,
    upvotedBy: selectedUpvotedBy,
    labels: selectedLabels,
    politicalSpectrum
  } = filters

  const { language } = useLanguage()
  const { data } = useFilters(language)
  const { data: isAdmin } = useIsAdmin()
  // `?channel=<id>`: editing a channel's filters. The banner shows only once it loads and only for its owner;
  // otherwise the param is ignored.
  const { data: editingChannel } = useChannel(isAdmin === true ? filters.editingChannelId : undefined)
  const showEditBanner = Boolean(filters.editingChannelId) && editingChannel?.my_role === 'owner'

  const t = translations[language]

  const BY_OPTIONS = [
    { label: t.byMe, value: 'by_me' },
    { label: t.byOthers, value: 'by_others' }
  ]

  const { languages = [], states = [], sources = [], labels = { items: [] } } = data || {}

  // Source types: a chip for each type that has sources, none when everything is radio (nothing to pick).
  const availableSourceTypes = SOURCE_TYPES.filter(type => sources.some(option => sourceTypeOf(option) === type))
  const showSourceTypeChips = availableSourceTypes.some(type => type !== 'radio')
  // Stable sort: radio, YouTube, podcast, keeping the backend's order within a type.
  const sourceOptions = sources
    .filter(option => selectedSourceTypes.length === 0 || selectedSourceTypes.includes(sourceTypeOf(option)))
    .map(option => ({ ...option, icon: SOURCE_TYPE_ICONS[sourceTypeOf(option)] }))
    .sort((a, b) => SOURCE_TYPES.indexOf(sourceTypeOf(a)) - SOURCE_TYPES.indexOf(sourceTypeOf(b)))

  const { filters: queryFilters, isReady: filtersReady } = useResolvedFilters(language)

  const { data: snippetData, isLoading } = useSnippets({
    pageSize: PAGE_SIZE,
    filters: queryFilters,
    language,
    orderBy: filters.order_by || 'latest',
    searchTerm: filters.searchTerm || '',
    enabled: filtersReady
  })

  const lastValueRef = useRef(0)
  // Only the first page carries the count; fall back to the last known value while loading.
  const totalSnippets = snippetData?.pages[0]?.total_snippets ?? lastValueRef.current

  useEffect(() => {
    if (!isLoading) {
      lastValueRef.current = totalSnippets
    }
  }, [isLoading, totalSnippets])

  const handleClearAll = () => {
    clearAll()
  }

  const handleToggle = (category: keyof SnippetFilters, value: string) => {
    const currentSet = new Set(filters[category] || [])
    if (currentSet.has(value)) {
      currentSet.delete(value)
    } else {
      currentSet.add(value)
    }
    const newValues = Array.from(currentSet)
    setFilter(category, newValues)
  }

  // Picking types also drops selected sources of other types, in the same URL update.
  const handleSourceTypeToggle = (type: SourceType) => {
    const nextTypes = selectedSourceTypes.includes(type)
      ? selectedSourceTypes.filter(selected => selected !== type)
      : [...selectedSourceTypes, type]
    const typeOfCode = new Map(sources.map(option => [option.value, sourceTypeOf(option)]))
    const nextSources =
      nextTypes.length === 0
        ? selectedSources
        : selectedSources.filter(code => nextTypes.includes(typeOfCode.get(code) ?? 'radio'))
    setFilters({ sourceTypes: nextTypes, sources: nextSources })
  }

  const handlePoliticalSpectrumChange = (value: PoliticalSpectrum | undefined) => {
    setFilter('politicalSpectrum', value)
  }

  return (
    <div className='hide-scrollbar fixed  inset-0 z-50 h-[100svh] overflow-y-auto bg-background-gray-lightest md:relative md:inset-auto  md:h-full md:w-80'>
      <div className='p-6'>
        <SidebarModeToggle />
        <div className='mb-4 flex h-[24px] items-center justify-between'>
          <CountUp
            start={lastValueRef.current}
            end={isLoading ? lastValueRef.current : totalSnippets}
            duration={1.5}
            separator=','
            preserveValue
            className='text-sm font-medium text-text-primary'
            formattingFn={n => {
              if (n >= 1000) {
                return `${(n / 1000).toFixed(1)}k snippets`
              }
              return `${n} ${n === 1 ? 'snippet' : 'snippets'}`
            }}
          />
          <div className='flex items-center gap-2'>
            {!isEmpty() && (
              <Button variant='ghost' onClick={handleClearAll} className='px-2 font-normal text-text-blue'>
                {t.reset}
              </Button>
            )}
            <Button variant='ghost' onClick={() => setShowSidebar(false)} className='md:hidden'>
              <X className='h-6 w-6' />
            </Button>
          </div>
        </div>

        {showEditBanner && editingChannel ? (
          <ChannelEditBanner channel={editingChannel} filters={filters} />
        ) : (
          <SaveChannelButton filters={filters} matchCount={isLoading ? undefined : totalSnippets} />
        )}

        <div>
          <h3 className='mb-2 mt-6 font-medium text-text-primary'>{t.sourceLanguage}</h3>
          <MultiSelect
            options={languages}
            onValueChange={values => setFilter('languages', values)}
            value={selectedLanguages}
            placeholder={t.selectLanguages}
            maxCount={2}
            className='w-full text-text-tertiary'
          />

          <h3 className='mb-2 mt-6 font-medium text-text-primary'>{t.state}</h3>
          <MultiSelect
            options={states}
            onValueChange={values => setFilter('states', values)}
            value={selectedStates}
            placeholder={t.selectStates}
            maxCount={2}
            className='w-full text-text-tertiary'
          />

          <h3 className='mb-2 mt-6 font-medium text-text-primary'>{t.source}</h3>
          {showSourceTypeChips && (
            <div role='group' aria-label={t.sources.typeFilterLabel} className='mb-2 flex flex-wrap gap-2'>
              {availableSourceTypes.map(type => (
                <RoundedToggleButton
                  key={`source-type-${type}`}
                  label={t.sources.type[type]}
                  icon={<SourceTypeIcon type={type} className='mr-1' />}
                  isActive={selectedSourceTypes.includes(type)}
                  onClick={() => handleSourceTypeToggle(type)}
                />
              ))}
            </div>
          )}
          <MultiSelect
            options={sourceOptions}
            onValueChange={values => setFilter('sources', values)}
            value={selectedSources}
            placeholder={t.selectSources}
            maxCount={2}
            className='w-full text-text-tertiary'
          />

          <h3 className='mb-2 mt-6 font-medium text-text-primary'>{t.label}</h3>
          <MultiSelect
            options={labels.items}
            onValueChange={values => setFilter('labels', values)}
            value={selectedLabels}
            placeholder={t.selectLabels}
            maxCount={3}
            className='w-full text-text-tertiary'
          />

          <h3 className='mb-2 mt-6 font-medium text-text-secondary'>{t.politicalSpectrum}</h3>
          <PoliticalSpectrumSlider value={politicalSpectrum} onChange={handlePoliticalSpectrumChange} />
        </div>

        <h3 className='mb-2 mt-6 font-semibold'>{t.labeled}</h3>
        <div className='flex flex-wrap gap-2'>
          {BY_OPTIONS.map(option => (
            <RoundedToggleButton
              key={`labelled-${option.value}`}
              label={option.label}
              isActive={selectedLabeledBy.includes(option.value)}
              onClick={() => handleToggle('labeledBy', option.value)}
            />
          ))}
        </div>

        <h3 className='mb-2 mt-6 font-semibold'>{t.starred}</h3>
        <div className='flex flex-wrap gap-2'>
          {BY_OPTIONS.map(option => (
            <RoundedToggleButton
              key={`starred-${option.value}`}
              label={option.label}
              isActive={selectedStarredBy.includes(option.value)}
              onClick={() => handleToggle('starredBy', option.value)}
            />
          ))}
        </div>

        <h3 className='mb-2 mt-6 font-semibold'>{t.upvoted}</h3>
        <div className='flex flex-wrap gap-2'>
          {BY_OPTIONS.map(option => (
            <RoundedToggleButton
              key={`upvoted-${option.value}`}
              label={option.label}
              isActive={selectedUpvotedBy.includes(option.value)}
              onClick={() => handleToggle('upvotedBy', option.value)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
