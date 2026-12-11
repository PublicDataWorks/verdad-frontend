import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AddFeedDialog from '../AddFeedDialog'
import { useAddFeedSource, useResolveFeedSource } from '@/hooks/useSourceAdmin'
import { ResolveFeedSourceError } from '@/apis/feedSourceResolve'
import type { ResolvedFeedSource, SourceStatsRow } from '@/types/sourceAdmin'

vi.mock('@/hooks/useSourceAdmin', () => ({ useAddFeedSource: vi.fn(), useResolveFeedSource: vi.fn() }))
vi.mock('@/hooks/useFilterOptions', () => ({ useFilters: () => ({ data: { states: [] } }) }))
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }))
vi.mock('@/providers/language', () => ({ useLanguage: () => ({ language: 'english' }) }))

interface Options<T> {
  onSuccess?: (value: T) => void
  onError?: (err: unknown) => void
}
const resolveMutate = vi.fn()
const addMutate = vi.fn()

const resolved: ResolvedFeedSource = {
  type: 'youtube',
  platform_id: 'UCabcdefghijklmnopqrstuv',
  display_name: 'Voz Media',
  homepage_url: 'https://vozmedia.example',
  language: 'es',
  expected_hours_per_day: 9,
  items_per_day: 2,
  recent_items: [{ title: 'Entrevista con alguien', published_at: '2026-12-10T10:00:00Z', duration_seconds: 4360 }]
}

const renderDialog = (existing: SourceStatsRow[] = [], onShowExisting = vi.fn(), onAdded = vi.fn()) =>
  render(
    <AddFeedDialog open onOpenChange={vi.fn()} existing={existing} onShowExisting={onShowExisting} onAdded={onAdded} />
  )

beforeEach(() => {
  resolveMutate.mockReset()
  addMutate.mockReset()
  vi.mocked(useResolveFeedSource).mockReturnValue({
    mutate: resolveMutate,
    isPending: false,
    reset: vi.fn()
  } as unknown as ReturnType<typeof useResolveFeedSource>)
  vi.mocked(useAddFeedSource).mockReturnValue({
    mutate: addMutate,
    isPending: false,
    reset: vi.fn()
  } as unknown as ReturnType<typeof useAddFeedSource>)
})

const checkLink = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Link'), 'https://www.youtube.com/@vozmedia')
  await user.click(screen.getByRole('button', { name: 'Check link' }))
}

describe('AddFeedDialog', () => {
  it('shows the server error inline when the link cannot be resolved', async () => {
    const user = userEvent.setup()
    resolveMutate.mockImplementation((_url, options: Options<never>) =>
      options.onError?.(new Error('That link is not a YouTube channel or a podcast feed'))
    )
    renderDialog()

    expect(screen.getByRole('button', { name: 'Check link' })).toBeDisabled()
    await checkLink(user)

    expect(screen.getByRole('alert')).toHaveTextContent('That link is not a YouTube channel or a podcast feed')
    expect(screen.getByLabelText('Link')).toBeInTheDocument()
  })

  it('lets the server check an @handle or a link without https://', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.type(screen.getByLabelText('Link'), '@vozmedia')
    await user.click(screen.getByRole('button', { name: 'Check link' }))
    expect(resolveMutate).toHaveBeenCalledWith('@vozmedia', expect.anything())
  })

  it('translates a known resolver error code instead of showing the English message', async () => {
    const user = userEvent.setup()
    resolveMutate.mockImplementation((_url, options: Options<never>) =>
      options.onError?.(new ResolveFeedSourceError('No fixture for https://x', 'upstream_error', 502))
    )
    renderDialog()
    await checkLink(user)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not open that link. Check it, or try again in a few minutes.'
    )
  })

  it('shows how many videos a day when YouTube gives no hours', async () => {
    const user = userEvent.setup()
    resolveMutate.mockImplementation((_url, options: Options<ResolvedFeedSource>) =>
      options.onSuccess?.({
        ...resolved,
        expected_hours_per_day: null,
        items_per_day: 1.7,
        recent_items: [{ title: null, published_at: null, duration_seconds: null }]
      })
    )
    renderDialog()
    await checkLink(user)

    expect(screen.getByText('About 1.7 new videos a day. Limit: 4 hours a day.')).toBeInTheDocument()
    expect(screen.getByText(/cannot estimate the hours of audio yet/)).toBeInTheDocument()
    expect(screen.getByText('Untitled')).toBeInTheDocument()
  })

  it('reviews the source, warns above the daily limit and adds it', async () => {
    const user = userEvent.setup()
    const onAdded = vi.fn()
    resolveMutate.mockImplementation((_url, options: Options<ResolvedFeedSource>) => options.onSuccess?.(resolved))
    addMutate.mockImplementation((_input, options: Options<{ id: string; display_name: string }>) =>
      options.onSuccess?.({ id: 'new-id', display_name: 'Voz Media' })
    )
    renderDialog([], vi.fn(), onAdded)

    await checkLink(user)
    expect(screen.getByText(/takes the newest videos or episodes, up to 4 hours a day/)).toBeInTheDocument()
    expect(screen.getByText('Entrevista con alguien')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Spanish' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Add source' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please give a short reason.')
    expect(addMutate).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Why are you adding it/), 'Covers Venezuelan politics')
    await user.click(screen.getByRole('button', { name: 'Add source' }))
    expect(addMutate).toHaveBeenCalledWith(
      {
        type: 'youtube',
        platformId: 'UCabcdefghijklmnopqrstuv',
        displayName: 'Voz Media',
        reason: 'Covers Venezuelan politics',
        locationState: '',
        languages: ['es'],
        homepageUrl: 'https://vozmedia.example'
      },
      expect.anything()
    )
    expect(onAdded).toHaveBeenCalledWith('new-id')
  })

  it('spots a source that is already in VERDAD', async () => {
    const user = userEvent.setup()
    const onShowExisting = vi.fn()
    resolveMutate.mockImplementation((_url, options: Options<ResolvedFeedSource>) => options.onSuccess?.(resolved))
    const existing = [
      {
        source: {
          id: 'old-id',
          type: 'youtube',
          external_id: resolved.platform_id,
          platform_id: resolved.platform_id,
          display_name: 'Voz Media',
          status: 'paused'
        }
      } as unknown as SourceStatsRow
    ]
    renderDialog(existing, onShowExisting)

    await checkLink(user)
    expect(screen.getByText('Voz Media is already in VERDAD (Paused).')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add source' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Show it' }))
    expect(onShowExisting).toHaveBeenCalledWith('old-id')
  })
})
