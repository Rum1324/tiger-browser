import { useLayoutEffect, useRef, useState } from 'react'

export type RingState = 'closed' | 'open' | null

export interface EdgeGeometry {
  /** Card size in CSS px. */
  width: number
  height: number
  radius: number
  ring: number
  gap: number
  frame: number
  lid: number
  dash: number
  space: number
}

/** The padding of the SVG around the card: the two lanes live in the 8 px gutter (DESIGN.md 2.3 rule 5). */
export const EDGE_PAD = 7

/**
 * The ring's path (inner lane, centred 1.5 px outside the card). Closed: the whole rounded rect.
 * Open: the same path without the top edge between two stubs of `lid` px. Pure, so it is tested.
 */
export function ringPath(g: EdgeGeometry, state: 'closed' | 'open'): string {
  const P = EDGE_PAD
  const o = g.ring / 2
  const x0 = P - o
  const y0 = P - o
  const x1 = P + g.width + o
  const y1 = P + g.height + o
  const r = g.radius + o
  const ccw = (x: number, y: number) => `A${r} ${r} 0 0 0 ${x} ${y}`
  const cw = (x: number, y: number) => `A${r} ${r} 0 0 1 ${x} ${y}`
  if (state === 'closed')
    return `M${x0 + r} ${y0}H${x1 - r}${cw(x1, y0 + r)}V${y1 - r}${cw(x1 - r, y1)}H${x0 + r}${cw(x0, y1 - r)}V${y0 + r}${cw(x0 + r, y0)}Z`
  return `M${x0 + r + g.lid} ${y0}H${x0 + r}${ccw(x0, y0 + r)}V${y1 - r}${ccw(x0 + r, y1)}H${x1 - r}${ccw(x1, y1 - r)}V${y0 + r}${ccw(x1 - r, y0)}H${x1 - r - g.lid}`
}

/**
 * The ring closing (DESIGN.md 6.1): two arms from the bottom centre that run out along the bottom,
 * up both sides and meet at the top centre (prototype boot.js). Pure.
 */
export function ringArms(g: EdgeGeometry): [string, string] {
  const P = EDGE_PAD
  const o = g.ring / 2
  const x0 = P - o
  const y0 = P - o
  const x1 = P + g.width + o
  const y1 = P + g.height + o
  const r = g.radius + o
  const cx = (x0 + x1) / 2
  const arm = (xa: number, sweep: 0 | 1) => {
    const corner = xa === x0 ? x0 + r : x1 - r
    return `M${cx} ${y1}H${corner}A${r} ${r} 0 0 ${sweep} ${xa} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 ${sweep} ${corner} ${y0}H${cx}`
  }
  return [arm(x0, 1), arm(x1, 0)]
}

/** A new version (6.1): the two stubs of the open ring grow toward the top centre and meet. Pure. */
export function lidArms(g: EdgeGeometry): [string, string] {
  const P = EDGE_PAD
  const o = g.ring / 2
  const x0 = P - o
  const y0 = P - o
  const x1 = P + g.width + o
  const r = g.radius + o
  const cx = (x0 + x1) / 2
  return [`M${x0 + r + g.lid} ${y0}H${cx}`, `M${x1 - r - g.lid} ${y0}H${cx}`]
}

/**
 * How a line arrives: `close` the ring closing after a first share, `version` the stubs meeting
 * after a new version, `draw` the frame drawn once round clockwise from the top left (6.2).
 * Reduced motion turns each into one 160 ms fade (CSS).
 */
export type EdgeMotion = 'close' | 'version' | 'draw' | null

/** The dashed frame (outer lane): its rectangle and a dash pattern that closes evenly. */
export function frameRect(g: EdgeGeometry) {
  const d = g.ring + g.gap + g.frame / 2
  const w = g.width + 2 * d
  const h = g.height + 2 * d
  const r = g.radius + d
  const perimeter = 2 * (w + h) - 8 * r + 2 * Math.PI * r
  const n = Math.max(1, Math.round(perimeter / (g.dash + g.space)))
  return {
    x: EDGE_PAD - d,
    y: EDGE_PAD - d,
    width: w,
    height: h,
    rx: r,
    dash: g.dash,
    gap: perimeter / n - g.dash,
  }
}

const px = (cs: CSSStyleDeclaration, name: string, fallback: number) =>
  Number.parseFloat(cs.getPropertyValue(name)) || fallback

/**
 * The two lines around the page card (DESIGN.md 2.1, 5.3), drawn in chrome pixels in the gutter,
 * never on the page: the ring in the Space colour (closed: the Space holds this version; open: an
 * older one) and the dashed ink frame (attached to the next question). Place it inside the
 * positioned card; it measures the card and follows its size.
 */
export function PageEdges({
  ring,
  frame,
  motion = null,
}: {
  ring: RingState
  frame: boolean
  motion?: EdgeMotion
}) {
  const ref = useRef<SVGSVGElement>(null)
  const [g, setG] = useState<EdgeGeometry | null>(null)
  // The SVG mounts only while a line is drawn: measure again when it appears.
  const drawn = !!ring || frame
  useLayoutEffect(() => {
    const card = ref.current?.parentElement
    if (!card || !drawn) return
    const measure = () => {
      const cs = getComputedStyle(card)
      const next: EdgeGeometry = {
        width: card.offsetWidth,
        height: card.offsetHeight,
        radius: px(cs, '--r-card', 10),
        ring: px(cs, '--ring', 3),
        gap: px(cs, '--ring-gap', 1),
        frame: px(cs, '--frame', 2),
        lid: px(cs, '--ring-lid', 44),
        dash: px(cs, '--frame-dash', 7),
        space: px(cs, '--frame-space', 5),
      }
      setG((prev) =>
        prev && prev.width === next.width && prev.height === next.height ? prev : next,
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(card)
    return () => ro.disconnect()
  }, [drawn])
  if (!ring && !frame) return null
  const w = g ? g.width + 2 * EDGE_PAD : 0
  const h = g ? g.height + 2 * EDGE_PAD : 0
  const f = g && frame ? frameRect(g) : null
  return (
    <svg
      ref={ref}
      className="edge"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      data-ring={ring ?? ''}
      data-frame={frame ? 'on' : ''}
    >
      {g && ring === 'closed' && motion === 'close'
        ? ringArms(g).map((d) => (
            <path
              key={d}
              className="edge-ring edge-ring--arm"
              pathLength={1}
              d={d}
              style={{ strokeWidth: g.ring }}
            />
          ))
        : null}
      {g && ring === 'closed' && motion === 'version' ? (
        <>
          <path className="edge-ring" d={ringPath(g, 'open')} style={{ strokeWidth: g.ring }} />
          {lidArms(g).map((d) => (
            <path
              key={d}
              className="edge-ring edge-ring--arm edge-ring--lid"
              pathLength={1}
              d={d}
              style={{ strokeWidth: g.ring }}
            />
          ))}
        </>
      ) : null}
      {g && ring && !(ring === 'closed' && (motion === 'close' || motion === 'version')) ? (
        <path className="edge-ring" d={ringPath(g, ring)} style={{ strokeWidth: g.ring }} />
      ) : null}
      {f && g ? (
        <>
          {motion === 'draw' ? (
            <defs>
              <mask id="edge-frame-draw" maskUnits="userSpaceOnUse">
                {/* A solid copy of the frame, revealed clockwise from the top left. */}
                <path
                  className="edge-frame-reveal"
                  pathLength={1}
                  d={`M${f.x + f.rx} ${f.y}H${f.x + f.width - f.rx}A${f.rx} ${f.rx} 0 0 1 ${f.x + f.width} ${f.y + f.rx}V${f.y + f.height - f.rx}A${f.rx} ${f.rx} 0 0 1 ${f.x + f.width - f.rx} ${f.y + f.height}H${f.x + f.rx}A${f.rx} ${f.rx} 0 0 1 ${f.x} ${f.y + f.height - f.rx}V${f.y + f.rx}A${f.rx} ${f.rx} 0 0 1 ${f.x + f.rx} ${f.y}`}
                  style={{ strokeWidth: g.frame + 2 }}
                />
              </mask>
            </defs>
          ) : null}
          <rect
            className="edge-frame"
            x={f.x}
            y={f.y}
            width={f.width}
            height={f.height}
            rx={f.rx}
            style={{ strokeWidth: g.frame }}
            strokeDasharray={`${f.dash} ${f.gap}`}
            mask={motion === 'draw' ? 'url(#edge-frame-draw)' : undefined}
          />
        </>
      ) : null}
    </svg>
  )
}
