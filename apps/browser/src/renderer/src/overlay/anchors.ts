import type { Rect } from '@tiger/shared'
import type { Placement } from './protocol'

/**
 * Popovers opened from a shortcut have no clicked element to sit next to. A designed component marks
 * its control with `data-overlay-anchor="<name>"` (the toolbar's downloads button, the capsule's
 * state chip…) and the popover is placed next to it; without one it goes under the toolbar's right
 * end. Rects are in CSS pixels of the main view, like page.setBounds.
 */
export function anchorRect(
  name: string,
  doc: Document | null = typeof document === 'undefined' ? null : document,
): Rect {
  const el = doc?.querySelector(`[data-overlay-anchor="${CSS.escape(name)}"]`)
  if (el) {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, width: r.width, height: r.height }
  }
  const width = doc?.defaultView?.innerWidth ?? 1440
  return { x: width - 48, y: 8, width: 32, height: 32 }
}

/** Popover rectangles from DESIGN.md 5.5 and 10.5 (popover 336 wide, model menu 360). */
export const POPOVER_SIZES = {
  popover: { width: 336, height: 240 },
  downloads: { width: 376, height: 420 },
  permission: { width: 336, height: 220 },
  'shared-menu': { width: 260, height: 240 },
  find: { width: 360, height: 48 },
  menu: { width: 280, height: 320 },
  'model-picker': { width: 360, height: 420 },
} as const

export function popoverAt(
  anchor: string,
  size: keyof typeof POPOVER_SIZES,
  side: 'below' | 'above' | 'start' | 'end' = 'below',
  align: 'start' | 'end' = 'end',
  /** 6 px under the trigger (DESIGN.md 5.5, 10.5); the Space menu sits 4 px under its header. */
  offset = 6,
): Placement {
  return {
    mode: 'popover',
    anchor: anchorRect(anchor),
    size: POPOVER_SIZES[size],
    side,
    align,
    offset,
  }
}

/**
 * A sheet, dialog or palette over the stage (DESIGN.md 2.6): its scrim covers the stage only and it
 * is centred there. Without a stage on screen it is centred in the window.
 */
export function stageModal(
  doc: Document | null = typeof document === 'undefined' ? null : document,
): Placement {
  // The stage is the page card and, when open, the ask panel beside it (DESIGN.md 4).
  const rects = ['stage', 'ask-panel']
    .map((name) => doc?.querySelector(`[data-region="${name}"]`)?.getBoundingClientRect())
    .filter((r): r is DOMRect => !!r && r.width > 0 && r.height > 0)
  if (!rects.length) return { mode: 'modal' }
  const left = Math.min(...rects.map((r) => r.left))
  const top = Math.min(...rects.map((r) => r.top))
  const right = Math.max(...rects.map((r) => r.right))
  const bottom = Math.max(...rects.map((r) => r.bottom))
  return { mode: 'modal', anchor: { x: left, y: top, width: right - left, height: bottom - top } }
}
