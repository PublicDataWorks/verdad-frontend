import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SidebarModeToggle from '../channels/SidebarModeToggle'
import { useIsAdmin } from '@/hooks/usePermission'
import { LAST_CHANNEL_ID_KEY, LAST_FILTERS_URL_KEY } from '@/utils/channelNav'

vi.mock('@/hooks/usePermission', () => ({ useIsAdmin: vi.fn() }))
vi.mock('@/providers/language', () => ({ useLanguage: () => ({ language: 'english' }) }))

const setAdmin = (data: boolean | undefined) =>
  vi
    .mocked(useIsAdmin)
    .mockReturnValue({ data, isLoading: data === undefined } as unknown as ReturnType<typeof useIsAdmin>)

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SidebarModeToggle />
    </MemoryRouter>
  )

beforeEach(() => {
  sessionStorage.clear()
})

describe('SidebarModeToggle', () => {
  it.each([false, undefined])('renders nothing when admin is %s', value => {
    setAdmin(value)
    renderAt('/search')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('marks Filters current on search and links Filters to the stored URL', () => {
    setAdmin(true)
    sessionStorage.setItem(LAST_FILTERS_URL_KEY, '/search?states=Texas')
    renderAt('/search')
    const filters = screen.getByRole('link', { name: 'Filters' })
    expect(filters).toHaveAttribute('aria-current', 'page')
    expect(filters).toHaveAttribute('href', '/search?states=Texas')
    expect(screen.getByRole('link', { name: 'Channels' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('navigation', { name: 'Sidebar mode' })).toBeInTheDocument()
  })

  it('marks Channels current on a channel and links it to the last channel', () => {
    setAdmin(true)
    sessionStorage.setItem(LAST_CHANNEL_ID_KEY, 'c1')
    renderAt('/channels/c1')
    const channels = screen.getByRole('link', { name: 'Channels' })
    expect(channels).toHaveAttribute('aria-current', 'page')
    expect(channels).toHaveAttribute('href', '/channels/c1')
    expect(screen.getByRole('link', { name: 'Filters' })).toHaveAttribute('href', '/search')
  })
})
