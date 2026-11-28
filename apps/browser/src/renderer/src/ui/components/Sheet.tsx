import type { SpaceHue } from '@tiger/shared'
import { type ReactNode, useRef } from 'react'
import { useFocusTrap } from '../a11y'
import { cx } from '../cx'

export interface SheetProps {
  /** The sheet's accessible name. */
  label: string
  /** The Space the content goes to (its wash and line on the right side). */
  hue?: SpaceHue | 'none'
  /** `sheet--thread` for the thread sheet. */
  className?: string
  testId?: string
  children: ReactNode
}

/**
 * `.sheet` (DESIGN.md 2.6, 5.5): the one door content leaves through. min(980, 100% − 48) wide,
 * 560 to 748 high, radius 14, two columns: `SheetMain` and `SheetSide`. Traps Tab.
 */
export function Sheet({ label, hue, className, testId, children }: SheetProps) {
  const ref = useRef<HTMLElement>(null)
  useFocusTrap(ref)
  return (
    <section
      ref={ref}
      className={cx('sheet', className)}
      aria-label={label}
      data-space={hue}
      data-testid={testId}
    >
      {children}
    </section>
  )
}

/** The left column: title, meta line, then the content (the Markdown box, the blocks). */
export function SheetMain({
  title,
  sub,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="sheet-main">
      <header className="sheet-head">
        <h2>{title}</h2>
        {sub ? <p className="sheet-sub">{sub}</p> : null}
      </header>
      {children}
    </div>
  )
}

/**
 * The right column. `space`: into the Space (its wash, entered across a 3 px line in its colour).
 * `once`: with one question only (paper-2, entered across the 2 px dashed ink line).
 */
export function SheetSide({ kind, children }: { kind: 'space' | 'once'; children: ReactNode }) {
  return <aside className={cx('sheet-side', `sheet-side--${kind}`)}>{children}</aside>
}

/** A labelled section of the side column. */
export function SideSection({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <section className="side-sec">
      <span className="field-label">{label}</span>
      {children}
    </section>
  )
}

/** The foot of the side column: the capture sentence, then the buttons (right aligned). */
export function SheetFoot({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <footer className="sheet-foot">
      {note ? <p className="foot-note">{note}</p> : null}
      <div className="foot-btns">{children}</div>
    </footer>
  )
}
