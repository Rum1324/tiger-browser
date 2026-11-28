import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Surface } from '../../app/router'
import { useSurface } from '../../app/surface'
import { type PageShareState, usePageShare } from '../../features/page-share'
import { type EdgeMotion, PageEdges, type RingState } from '../components/PageEdges'
import { launchGhost } from './ghost'

/**
 * The ring a surface draws (DESIGN.md 2.3 rule 2, 5.6): pages the Space can read (Space home, an
 * item) carry the closed ring; Tiger's own pages carry none, except that a crashed page the Space
 * holds keeps the ring of its URL (11.16). Pure.
 */
export function ringFor(surface: Surface, share: Pick<PageShareState, 'state'>): RingState {
  if (surface.name === 'space-home' || surface.name === 'item') return 'closed'
  if (surface.name !== 'page' && surface.name !== 'page-problem') return null
  if (surface.name === 'page-problem' && surface.problem.kind !== 'crashed') return null
  // Just shared (03c): the Space holds this version now, so the ring is closed.
  return share.state === 'fresh' || share.state === 'just-shared'
    ? 'closed'
    : share.state === 'stale'
      ? 'open'
      : null
}

/** How long a line's arrival is kept before it is drawn plainly again (longest sequence + margin). */
const MOTION_MS = 900

/**
 * The motion of DESIGN.md 6.1 and 6.2 for the active tab's card: the ring closes after a first share,
 * the stubs meet after a new version, the frame is drawn once round when the page is attached.
 * Navigation never animates (2.3 rule 1): only a change on the same tab and URL does. While the ring
 * closes, the window carries `is-sharing` for the chrome's share sequence (the tab's seal, the
 * capsule, the shelf making room; app.css "motion: sharing").
 */
function useEdgeMotion(share: PageShareState): EdgeMotion {
  const [motion, setMotion] = useState<EdgeMotion>(null)
  const prev = useRef<{ tab: string | null; state: string; attached: boolean } | null>(null)
  const outcome = share.state === 'just-shared' ? share.outcome : null
  useEffect(() => {
    const p = prev.current
    prev.current = { tab: share.tabId, state: share.state, attached: share.attached }
    if (!p || p.tab !== share.tabId) return
    let next: EdgeMotion = null
    if (share.state === 'just-shared' && p.state !== 'just-shared')
      next = outcome === 'new' ? 'close' : outcome === 'version' ? 'version' : null
    else if (share.attached && !p.attached) next = 'draw'
    if (!next) return
    setMotion(next)
    const frame = document.querySelector('[data-region="window"]')
    const ghost = next === 'close' ? launchGhost(document, MOTION_MS) : () => {}
    if (next === 'close') frame?.classList.add('is-sharing')
    const timer = setTimeout(() => {
      setMotion(null)
      frame?.classList.remove('is-sharing')
    }, MOTION_MS)
    return () => {
      clearTimeout(timer)
      ghost()
      frame?.classList.remove('is-sharing')
    }
  }, [share.tabId, share.state, share.attached, outcome])
  return motion
}

/**
 * The page card in the stage (DESIGN.md 5.3): radius 10, a 1 px Space line when it has no ring, and
 * the two lines drawn in the gutter around it. It holds the page slot (the native view is placed
 * over it) or the surface that replaces the page.
 */
export function PageCard({ children }: { children: ReactNode }) {
  const { surface } = useSurface()
  const share = usePageShare()
  const ring = ringFor(surface, share)
  const frame = (surface.name === 'page' || surface.name === 'page-problem') && share.attached
  const motion = useEdgeMotion(share)
  return (
    <section
      className="card card--page"
      data-ring={ring ?? ''}
      data-frame={frame ? 'on' : ''}
      data-testid="page-card"
    >
      {children}
      <PageEdges ring={ring} frame={frame} motion={motion} />
    </section>
  )
}
