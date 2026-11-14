import { readFileSync } from 'node:fs'
import { render, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import HazeProto from './HazeProto.jsx'

const src = readFileSync('public/portfolio/haze/proto/Proto.dc.html', 'utf8') // vitest runs from the project root

describe('HazeProto', () => {
  it('runs the exported prototype: renders the welcome screen and navigates on click', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ text: async () => src })))
    const { container } = render(<HazeProto />)
    const active = () => container.querySelector('.pg.on').textContent

    await waitFor(() => expect(active()).toContain('Your music'))
    expect(container.innerHTML).not.toContain('/_blob/') // every asset points at the local copy

    const start = [...container.querySelectorAll('.pg.on a')].find((a) => a.textContent.includes('시작하기'))
    fireEvent.click(start)
    expect(active()).toContain('01 / 03')
    vi.unstubAllGlobals()
  })
})
