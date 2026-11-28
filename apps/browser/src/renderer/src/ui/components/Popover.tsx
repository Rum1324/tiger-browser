import type { ReactNode } from 'react'
import { cx } from '../cx'

export interface PopoverProps {
  /** 13/600 heading; also the popover's accessible name. */
  title?: ReactNode
  /** `pop--perm`, `pop--list`… */
  className?: string
  labelledBy?: string
  children?: ReactNode
}

/**
 * `.pop` (DESIGN.md 5.5, 10.5): 336 wide, padding 16 16 12, radius 10, opaque, `--shadow-menu`.
 * Drawn inside an overlay popover surface; Esc and a click outside close it (OverlayRoot).
 */
export function Popover({ title, className, labelledBy, children }: PopoverProps) {
  return (
    <section className={cx('pop', className)} aria-labelledby={labelledBy}>
      {title ? <h3 id={labelledBy}>{title}</h3> : null}
      {children}
    </section>
  )
}

/** `.pop-rule`: one fact in mono on paper-2 (the matched rule). */
export function PopoverFact({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <dl className="pop-rule">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </dl>
  )
}

/** `.pop-facts`: rows of label and value with rules. */
export function PopoverFacts({
  rows,
}: {
  rows: readonly { label: ReactNode; value: ReactNode }[]
}) {
  return (
    <dl className="pop-facts">
      {rows.map((r, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: positional rows
        <div key={i}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function PopoverFoot({ split, children }: { split?: boolean; children: ReactNode }) {
  return <div className={cx('pop-foot', split && 'pop-foot--split')}>{children}</div>
}
