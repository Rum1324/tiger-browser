import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'
import { useStore } from '../lib/store'
import type { OverlayGuest } from './guest'
import type { DismissReason, ResolvedPlacement } from './protocol'
import { surfaceComponent } from './registry'
import type { OverlaySurfaceName, SurfaceEvent, SurfaceProps, SurfaceResult } from './surfaces'

export interface OverlaySurfaceApi<N extends OverlaySurfaceName> {
  id: string
  surface: N
  props: SurfaceProps<N>
  placement: ResolvedPlacement
  /** Close with a result. */
  resolve(value: SurfaceResult<N>): void
  dismiss(reason?: DismissReason): void
  /** An intermediate action; the surface stays open (the host may update its props). */
  emit(event: SurfaceEvent<N>): void
}

const SurfaceContext = createContext<OverlaySurfaceApi<OverlaySurfaceName> | null>(null)

/** Inside a surface component: its props and how to answer. */
export function useOverlaySurface<N extends OverlaySurfaceName>(_name?: N): OverlaySurfaceApi<N> {
  const api = useContext(SurfaceContext)
  if (!api) throw new Error('useOverlaySurface() outside an overlay surface')
  return api as unknown as OverlaySurfaceApi<N>
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The overlay view's root. It draws the surface the host asked for and handles what every surface
 * shares: focus moves into the surface when it appears; Escape dismisses. A dialog, sheet, menu or
 * popover covers the window with a transparent ground: a pointerdown anywhere outside the surface
 * dismisses it and is consumed, so the click does nothing else. A menu or popover also closes when
 * the window loses focus. A hover card is only read: it takes no focus and is closed by the host.
 * Only then does it tell the host the surface is shown, so the view is raised already painted.
 */
export function OverlayRoot({
  guest,
  fallback,
}: {
  guest: OverlayGuest
  fallback?: (name: OverlaySurfaceName) => ReactNode
}) {
  const current = useStore(guest.store, (s) => s.current)
  const surfaceRef = useRef<HTMLDivElement>(null)

  const api = useMemo<OverlaySurfaceApi<OverlaySurfaceName> | null>(() => {
    if (!current) return null
    const id = current.id
    return {
      id,
      surface: current.surface,
      props: current.props as SurfaceProps<OverlaySurfaceName>,
      placement: current.placement,
      resolve: (value) => guest.resolve(id, value),
      dismiss: (reason = 'closed') => guest.dismiss(id, reason),
      emit: (event) => guest.emit(id, event),
    }
  }, [current, guest])

  // Focus handover, then "shown" (once per surface id).
  const shownId = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!current || shownId.current === current.id) return
    shownId.current = current.id
    const root = surfaceRef.current
    if (root && current.placement.mode !== 'hovercard') {
      const target =
        root.querySelector<HTMLElement>('[data-autofocus]') ??
        root.querySelector<HTMLElement>(FOCUSABLE) ??
        root
      target.focus({ preventScroll: true })
    }
    guest.shown(current.id)
  }, [current, guest])

  useEffect(() => {
    if (!current) return
    const id = current.id
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault()
        guest.dismiss(id, 'escape')
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (current.placement.mode === 'hovercard') return
      const root = surfaceRef.current
      if (root && e.target instanceof Node && root.contains(e.target)) return
      // The ground takes the click: closing the menu is all it does.
      e.preventDefault()
      e.stopPropagation()
      // The thread sheet holds choices that a stray click would lose (DESIGN.md 11.10): its scrim
      // takes the click and does nothing.
      if (current.surface === 'share-thread') return
      guest.dismiss(id, 'outside')
    }
    // Switching to another app closes a menu or popover, as native menus do.
    let focused = document.hasFocus()
    const onFocus = () => {
      focused = true
    }
    const onBlur = () => {
      if (focused && current.placement.mode === 'popover') guest.dismiss(id, 'blur')
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
    }
  }, [current, guest])

  if (!current || !api) return null
  const Component = surfaceComponent(current.surface)
  const placement = current.placement
  // A popover is drawn at its rectangle inside the full-window view; a hover card fills its view.
  // A sheet, dialog or palette given the stage's rectangle (DESIGN.md 2.6) puts its scrim there only
  // and is centred in it; the sidebar and the toolbar stay as they are, on the transparent ground.
  const rect =
    placement.mode === 'popover'
      ? placement.bounds
      : placement.mode === 'modal'
        ? placement.anchor
        : null
  const at = rect
    ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
    : undefined
  const staged = placement.mode === 'modal' && !!rect
  return (
    <div
      data-overlay-root=""
      data-mode={placement.mode}
      data-staged={staged ? '' : undefined}
      data-surface-name={current.surface}
    >
      {placement.mode === 'hovercard' ? null : (
        <div data-overlay-backdrop="" style={staged ? at : undefined} />
      )}
      <div
        ref={surfaceRef}
        data-overlay-surface=""
        {...(placement.mode === 'hovercard'
          ? { role: 'tooltip' }
          : { role: 'dialog', 'aria-modal': placement.mode === 'modal' ? true : undefined })}
        tabIndex={-1}
        style={at}
      >
        <SurfaceContext.Provider value={api}>
          {Component ? <Component key={current.id} /> : (fallback?.(current.surface) ?? null)}
        </SurfaceContext.Provider>
      </div>
    </div>
  )
}
