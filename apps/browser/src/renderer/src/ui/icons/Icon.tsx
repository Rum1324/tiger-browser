import { createElement } from 'react'
import { cx } from '../cx'
import { ICON_DATA, type IconName } from './icon-data'

export type { IconName }

export interface IconProps {
  name: IconName
  /** Rendered size in CSS px (16 by default). */
  size?: number
  /** Stroke in CSS px at the rendered size: 1.5, or 1.25 inside key caps (DESIGN.md 13). */
  weight?: number
  className?: string
  /** A label makes the glyph an image for assistive technology; without one it is decorative. */
  label?: string
}

/**
 * One glyph of Tiger's own icon set (design/final/prototype/icons.js, synced by `pnpm icons:sync`):
 * 16 px grid, round caps and joins, the stroke kept at 1.5 CSS px whatever the size.
 */
export function Icon({ name, size = 16, weight = 1.5, className, label }: IconProps) {
  const stroke = Math.round((weight * 16 * 100) / size) / 100
  const shared = {
    className: cx('i', className),
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  const parts = ICON_DATA[name].map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))
  if (label)
    return (
      <svg {...shared} role="img" aria-label={label}>
        <title>{label}</title>
        {parts}
      </svg>
    )
  return (
    <svg {...shared} aria-hidden="true">
      {parts}
    </svg>
  )
}
