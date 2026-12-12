import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ChannelShareDialog from '../channels/ChannelShareDialog'
import { useAddChannelMember, useRemoveChannelMember } from '@/hooks/useChannels'
import type { Channel } from '@/types/channel'

vi.mock('@/hooks/useChannels', () => ({ useAddChannelMember: vi.fn(), useRemoveChannelMember: vi.fn() }))
vi.mock('@/hooks/useUsers', () => ({
  useUsers: () => ({
    data: [{ id: 'u3', email: 'luis@x.org', raw_user_meta_data: { name: 'Luis', avatar_url: '' } }]
  })
}))
vi.mock('@/providers/language', () => ({ useLanguage: () => ({ language: 'english' }) }))

const addMutate = vi.fn()
const removeMutate = vi.fn()

const channel = (overrides: Partial<Channel> = {}): Channel => ({
  id: 'c1',
  name: 'Texas',
  description: '',
  filters: {},
  search_term: '',
  order_by: 'latest',
  owner_id: 'u1',
  my_role: 'owner',
  is_published: false,
  published_at: null,
  member_count: 1,
  last_seen_at: null,
  created_at: '',
  updated_at: '',
  owner: { id: 'u1', email: 'ana@x.org', name: 'Ana', avatar_url: null },
  members: [{ id: 'u2', email: 'jorge@x.org', name: 'Jorge', avatar_url: null, added_at: '', can_open: false }],
  label_names: [],
  missing_label_count: 0,
  digest: { frequency: 'off', weekday: 1, content: 'starred_and_new', last_sent_at: null },
  ...overrides
})

const renderDialog = (value: Channel) =>
  render(
    <MemoryRouter>
      <ChannelShareDialog channel={value} onClose={vi.fn()} />
    </MemoryRouter>
  )

beforeEach(() => {
  addMutate.mockReset()
  removeMutate.mockReset()
  vi.mocked(useAddChannelMember).mockReturnValue({ mutate: addMutate, isPending: false } as never)
  vi.mocked(useRemoveChannelMember).mockReturnValue({ mutate: removeMutate, isPending: false } as never)
})

describe('ChannelShareDialog', () => {
  it('adds a member with the trimmed email', async () => {
    renderDialog(channel())
    await userEvent.type(screen.getByLabelText('Email'), '  luis@x.org  ')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(addMutate).toHaveBeenCalledWith({ id: 'c1', email: 'luis@x.org' }, expect.anything())
  })

  it('shows the translated error and stays open when no account uses the email', async () => {
    addMutate.mockImplementation((_vars, { onError }: { onError: (err: unknown) => void }) =>
      onError({ message: 'No VERDAD account uses that email' })
    )
    renderDialog(channel())
    await userEvent.type(screen.getByLabelText('Email'), 'nobody@x.org')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No VERDAD account uses that email.'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('asks for an email before calling the server', async () => {
    renderDialog(channel())
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an email address.')
    expect(addMutate).not.toHaveBeenCalled()
  })

  it('lets the owner remove a member and marks people without access', async () => {
    renderDialog(channel())
    expect(screen.getByText(/No access yet/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Jorge' }))
    expect(removeMutate).toHaveBeenCalledWith({ id: 'c1', userId: 'u2' }, expect.anything())
  })

  it('shows a member no add field and no remove buttons', () => {
    renderDialog(channel({ my_role: 'member' }))
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
  })
})
