import { Fragment, type ReactNode } from 'react'
import { cx } from '../cx'

/**
 * Provenance in type (DESIGN.md 2.5): parts joined by 「・」, one line, tabular figures, 12 px.
 * Empty parts are skipped.
 */
export function Byline({ parts, className }: { parts: readonly ReactNode[]; className?: string }) {
  const shown = parts.filter((p) => p !== null && p !== undefined && p !== false && p !== '')
  return (
    <span className={cx('byline', className)}>
      {shown.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional
        <Fragment key={i}>
          {i > 0 ? <i className="sep">・</i> : null}
          {p}
        </Fragment>
      ))}
    </span>
  )
}
