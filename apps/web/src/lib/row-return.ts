import { type ComponentPublicInstance, nextTick } from 'vue'

// Returning to a table row after its edit form or preview closes (admin Mappings and Federal
// categories). Opening the form moves focus into it, and the browser scrolls there; closing it
// removes the form and changes the page height, so the row ended up somewhere else in the
// window and focus fell to <body>. remember() notes where the row's button is in the window;
// restore() finds the button again by its row key (the row may have re-rendered or moved after
// a save), scrolls the window by the distance it moved, and focuses it without a scroll of its
// own (WCAG 2.4.3). The scroll is instant, so it also suits prefers-reduced-motion.
// Call restore() after the form closes, and again once the refetch after a save settles.

type RefTarget = Element | ComponentPublicInstance | null

export function useRowReturn() {
  const buttons = new Map<string, HTMLElement>()
  let anchor: {
    key: string
    top: number
    fallback: HTMLElement | null
    origin: Element | null
  } | null = null

  /** A function ref for the row's button: `:ref="rows.register(key)"`. */
  function register(key: string) {
    return (el: RefTarget) => {
      if (el instanceof HTMLElement) buttons.set(key, el)
      else if (buttons.get(key)?.isConnected === false) buttons.delete(key)
    }
  }

  /** Notes where the row's button is now. Without a registered row, uses `el` (or the focus). */
  function remember(key: string, el?: HTMLElement | null) {
    const origin = document.activeElement
    const fallback = el ?? (origin instanceof HTMLElement ? origin : null)
    const target = buttons.get(key) ?? fallback
    if (!target) {
      anchor = null
      return
    }
    anchor = { key, top: target.getBoundingClientRect().top, fallback, origin }
  }

  /** Puts the row's button back where it was in the window and focuses it. */
  async function restore() {
    await nextTick()
    if (!anchor) return
    const fromKey = buttons.get(anchor.key)
    const target = fromKey?.isConnected ? fromKey : anchor.fallback
    if (!target?.isConnected) return
    const active = document.activeElement
    // Focus is still where the user left it (or fell to <body>), else they have moved on:
    // then leave the scroll and the focus alone.
    const stayed =
      !active || active === document.body || active === target || active === anchor.origin
    if (!stayed && active.isConnected) return
    const delta = target.getBoundingClientRect().top - anchor.top
    if (delta !== 0) window.scrollBy({ top: delta, behavior: 'instant' })
    target.focus({ preventScroll: true })
  }

  return { register, remember, restore }
}
