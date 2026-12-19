import { afterEach, describe, expect, it, vi } from 'vitest'

import { useRowReturn } from './row-return'

// Returning to a table row after its edit form closes: the row's button comes back to the
// same place in the window, and gets focus without a scroll of its own.

function button(top: number): HTMLButtonElement {
  const el = document.createElement('button')
  document.body.append(el)
  el.getBoundingClientRect = () => ({ top }) as DOMRect
  return el
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('useRowReturn', () => {
  it('scrolls by the distance the row moved, then focuses it without a scroll', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const edit = button(300)
    rows.register('a')(edit)
    rows.remember('a')
    edit.getBoundingClientRect = () => ({ top: 820 }) as DOMRect
    const focus = vi.spyOn(edit, 'focus')
    await rows.restore()
    expect(scrollBy).toHaveBeenCalledWith({ top: 520, behavior: 'instant' })
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(edit)
  })

  it('finds the row by its key, not by the element it remembered', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const old = button(300)
    rows.register('a')(old)
    rows.remember('a')
    rows.register('a')(null)
    old.remove()
    const moved = button(100)
    rows.register('a')(moved)
    await rows.restore()
    expect(scrollBy).toHaveBeenCalledWith({ top: -200, behavior: 'instant' })
    expect(document.activeElement).toBe(moved)
  })

  it('does not scroll when the row did not move', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const edit = button(300)
    rows.register('a')(edit)
    rows.remember('a')
    await rows.restore()
    expect(scrollBy).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(edit)
  })

  it('leaves the page alone when the user has moved focus elsewhere', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const edit = button(300)
    rows.register('a')(edit)
    rows.remember('a')
    edit.getBoundingClientRect = () => ({ top: 500 }) as DOMRect
    const other = button(0)
    other.focus()
    await rows.restore()
    expect(scrollBy).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(other)
  })

  it('can restore again after a refetch, against the first position', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const edit = button(300)
    rows.register('a')(edit)
    rows.remember('a')
    edit.getBoundingClientRect = () => ({ top: 400 }) as DOMRect
    await rows.restore()
    edit.getBoundingClientRect = () => ({ top: 340 }) as DOMRect
    await rows.restore()
    expect(scrollBy.mock.calls).toEqual([
      [{ top: 100, behavior: 'instant' }],
      [{ top: 40, behavior: 'instant' }],
    ])
  })

  it('falls back to the element given when the key has no row', async () => {
    vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    const rows = useRowReturn()
    const bulk = button(50)
    rows.remember('', bulk)
    await rows.restore()
    expect(document.activeElement).toBe(bulk)
  })

  it('does nothing when nothing was remembered', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
    await useRowReturn().restore()
    expect(scrollBy).not.toHaveBeenCalled()
  })
})
