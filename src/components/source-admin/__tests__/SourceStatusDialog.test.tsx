import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SourceStatusDialog from '../SourceStatusDialog'
import { useSetSourceStatus } from '@/hooks/useSourceAdmin'
import { toast } from '@/hooks/use-toast'
import type { SourceStatsRow } from '@/types/sourceAdmin'

vi.mock('@/hooks/useSourceAdmin', () => ({ useSetSourceStatus: vi.fn() }))
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }))
vi.mock('@/providers/language', () => ({ useLanguage: () => ({ language: 'english' }) }))

interface MutateOptions {
  onSuccess?: () => void
  onError?: (err: unknown) => void
}
const mutate = vi.fn()

const row = {
  source: { id: 's1', type: 'radio', display_name: 'Radio Mambí', status: 'active' }
} as unknown as SourceStatsRow

beforeEach(() => {
  mutate.mockReset()
  vi.mocked(toast).mockReset()
  vi.mocked(useSetSourceStatus).mockReturnValue({ mutate, isPending: false } as unknown as ReturnType<
    typeof useSetSourceStatus
  >)
})

describe('SourceStatusDialog', () => {
  it('asks for a reason before pausing', async () => {
    const user = userEvent.setup()
    render(<SourceStatusDialog target={{ row, action: 'pause' }} onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Pause' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please give a short reason.')
    expect(mutate).not.toHaveBeenCalled()
  })

  it('pauses with the reason and closes on success', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    mutate.mockImplementation((_vars, options: MutateOptions) => options.onSuccess?.())
    render(<SourceStatusDialog target={{ row, action: 'pause' }} onClose={onClose} />)

    expect(screen.getByText(/stops recording it/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Reason/), 'Music only for two weeks')
    await user.click(screen.getByRole('button', { name: 'Pause' }))

    expect(mutate).toHaveBeenCalledWith(
      { sourceId: 's1', status: 'paused', reason: 'Music only for two weeks' },
      expect.anything()
    )
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Radio Mambí is paused.' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('confirms a removal in a second step, with focus on Go back', async () => {
    const user = userEvent.setup()
    render(<SourceStatusDialog target={{ row, action: 'remove' }} onClose={vi.fn()} />)

    await user.type(screen.getByLabelText(/Reason/), 'Station went off the air')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(mutate).not.toHaveBeenCalled()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Go back' })).toHaveFocus())
    expect(screen.getByText('Reason: "Station went off the air"')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Yes, remove it' }))
    expect(mutate).toHaveBeenCalledWith(
      { sourceId: 's1', status: 'retired', reason: 'Station went off the air' },
      expect.anything()
    )
  })

  it('shows a server error inline and stays open', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    mutate.mockImplementation((_vars, options: MutateOptions) => options.onError?.({ message: 'No such source' }))
    render(<SourceStatusDialog target={{ row, action: 'pause' }} onClose={onClose} />)

    await user.type(screen.getByLabelText(/Reason/), 'Testing it')
    await user.click(screen.getByRole('button', { name: 'Pause' }))

    expect(screen.getByRole('alert')).toHaveTextContent('That source no longer exists. Refresh the page.')
    expect(onClose).not.toHaveBeenCalled()
  })
})
