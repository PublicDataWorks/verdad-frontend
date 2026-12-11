import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import SourceLinkBack from '../SourceLinkBack'
import { SourceBadge } from '../SourceBadge'
import type { SnippetSource } from '@/types/source'

const source = (overrides: Partial<SnippetSource> = {}): SnippetSource => ({
  snippet_id: 's1',
  source_type: 'youtube',
  source_name: 'Voz Media',
  source_code: 'VOZMEDIA',
  original_url: 'https://www.youtube.com/watch?v=abc&t=754',
  original_offset_seconds: 754,
  item_title: 'Entrevista',
  published_at: '2026-12-03T14:05:00Z',
  ...overrides
})

describe('SourceLinkBack', () => {
  it('links to YouTube in a new tab with the time in the link text', () => {
    render(<SourceLinkBack source={source()} language='english' />)

    const link = screen.getByRole('link', { name: /Watch on YouTube at 12:34/ })
    expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abc&t=754')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveTextContent('(opens in a new tab)')
    expect(screen.getByText(/From the video "Entrevista" \(published Dec 3, 2026\)/)).toBeInTheDocument()
  })

  it('shows the podcast time as text outside the link', () => {
    render(
      <SourceLinkBack
        source={source({
          source_type: 'podcast',
          original_url: 'https://pod.example/ep',
          original_offset_seconds: 2467,
          item_title: null
        })}
        language='spanish'
      />
    )

    expect(screen.getByRole('link', { name: /Abrir episodio/ })).not.toHaveTextContent('41:07')
    expect(screen.getByText('Este fragmento empieza en 41:07 del episodio.')).toBeInTheDocument()
  })

  it('renders no link for an unsafe URL', () => {
    render(<SourceLinkBack source={source({ original_url: 'ftp://example.com/x' })} language='english' />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(/From the video/)).toBeInTheDocument()
  })

  it('renders nothing for radio, for an unknown source, or inline without a link', () => {
    const { container: radio } = render(
      <SourceLinkBack source={source({ source_type: 'radio', original_url: null })} language='english' />
    )
    const { container: unknown } = render(<SourceLinkBack source={undefined} language='english' />)
    const { container: inline } = render(
      <SourceLinkBack source={source({ original_url: null })} language='english' variant='inline' />
    )

    expect(radio).toBeEmptyDOMElement()
    expect(unknown).toBeEmptyDOMElement()
    expect(inline).toBeEmptyDOMElement()
  })

  it('renders the compact link inline', () => {
    render(<SourceLinkBack source={source()} language='english' variant='inline' />)

    expect(screen.getByRole('link', { name: /Watch on YouTube at 12:34/ })).toHaveAttribute('target', '_blank')
    expect(screen.queryByText(/From the video/)).not.toBeInTheDocument()
  })
})

describe('SourceBadge', () => {
  it('labels a radio source for screen readers only', () => {
    render(<SourceBadge type='radio' language='english' />)

    expect(screen.getByRole('img', { name: 'Radio' })).toBeInTheDocument()
  })

  it('shows the translated label for feeds', () => {
    render(<SourceBadge type='podcast' language='spanish' />)

    expect(screen.getByText('Pódcast')).toBeInTheDocument()
  })
})
