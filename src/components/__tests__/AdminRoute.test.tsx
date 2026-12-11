import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminRoute from '../AdminRoute'
import { useIsAdmin } from '@/hooks/usePermission'
import { toast } from '@/hooks/use-toast'

vi.mock('@/hooks/usePermission', () => ({ useIsAdmin: vi.fn() }))
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }))
vi.mock('@/providers/language', () => ({ useLanguage: () => ({ language: 'english' }) }))

const setAdmin = (state: { data?: boolean; isLoading: boolean }) =>
  vi.mocked(useIsAdmin).mockReturnValue(state as unknown as ReturnType<typeof useIsAdmin>)

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AdminRoute />}>
          <Route path='/admin/sources' element={<p>Admin page</p>} />
        </Route>
        <Route path='/search' element={<p>Search page</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  vi.mocked(toast).mockReset()
})

describe('AdminRoute', () => {
  it('shows the page to admins', () => {
    setAdmin({ data: true, isLoading: false })
    renderAt('/admin/sources')
    expect(screen.getByText('Admin page')).toBeInTheDocument()
    expect(toast).not.toHaveBeenCalled()
  })

  it('waits while roles load', () => {
    setAdmin({ data: undefined, isLoading: true })
    renderAt('/admin/sources')
    expect(screen.getByText('Checking your access...')).toBeInTheDocument()
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument()
  })

  it('sends everyone else to search with a short note', () => {
    setAdmin({ data: false, isLoading: false })
    renderAt('/admin/sources')
    expect(screen.getByText('Search page')).toBeInTheDocument()
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Only admins can manage sources.' }))
  })
})
