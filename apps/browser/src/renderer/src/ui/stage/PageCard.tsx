import type { ReactNode } from 'react'
import type { Surface } from '../../app/router'
import { useSurface } from '../../app/surface'
import { type PageShareState, usePageShare } from '../../features/page-share'
import { PageEdges, type RingState } from '../components/PageEdges'

/**
 * The ring a surface draws (DESIGN.md 2.3 rule 2, 5.6): pages the Space can read (Space home, an
 * item) carry the closed ring; Tiger's own pages carry none, except that a crashed page the Space
 * holds keeps the ring of its URL (11.16). Pure.
 */
export function ringFor(surface: Surface, share: Pick<PageShareState, 'state'>): RingState {
  if (surface.name === 'space-home' || surface.name === 'item') return 'closed'
  if (surface.name !== 'page' && surface.name !== 'page-problem') return null
  if (surface.name === 'page-problem' && surface.problem.kind !== 'crashed') return null
  return share.state === 'fresh' ? 'closed' : share.state === 'stale' ? 'open' : null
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
  return (
    <section
      className="card card--page"
      data-ring={ring ?? ''}
      data-frame={frame ? 'on' : ''}
      data-testid="page-card"
    >
      {children}
      <PageEdges ring={ring} frame={frame} />
    </section>
  )
}
