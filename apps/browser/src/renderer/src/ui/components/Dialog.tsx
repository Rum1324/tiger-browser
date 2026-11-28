import type { SpaceHue } from '@tiger/shared'
import { type ReactNode, useId, useRef } from 'react'
import { useFocusTrap } from '../a11y'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'

export interface DialogProps {
  title: ReactNode
  /** The identity head (seal 40 and a byline) instead of a plain title. */
  lead?: ReactNode
  byline?: ReactNode
  /** The Space the dialog is about: its seal and confirm button are in that colour (10.6). */
  hue?: SpaceHue | 'none'
  /** `dialog--form` */
  className?: string
  /** Buttons, right aligned; `footNote` sits at their left. */
  footer: ReactNode
  footNote?: ReactNode
  /** The failure of the last attempt (10.6 `.dialog-error`). */
  error?: ReactNode
  children?: ReactNode
  role?: 'dialog' | 'alertdialog'
  testId?: string
}

/** `.dialog` (DESIGN.md 5.5, 10.6): 560 wide, padding 24 24 20, radius 14. Traps Tab. */
export function Dialog({
  title,
  lead,
  byline,
  hue,
  className,
  footer,
  footNote,
  error,
  children,
  role = 'dialog',
  testId,
}: DialogProps) {
  const ref = useRef<HTMLElement>(null)
  const titleId = useId()
  useFocusTrap(ref)
  const heading = <h2 id={titleId}>{title}</h2>
  return (
    <section
      ref={ref}
      className={cx('dialog', className)}
      role={role}
      aria-labelledby={titleId}
      data-space={hue}
      data-testid={testId}
    >
      {lead ? (
        <header className="dialog-id">
          {lead}
          <div>
            {heading}
            {byline ? <div className="dialog-by">{byline}</div> : null}
          </div>
        </header>
      ) : (
        <>
          {heading}
          {byline ? <div className="dialog-by">{byline}</div> : null}
        </>
      )}
      {children}
      {error ? (
        <div className="dialog-error" role="alert">
          <Icon name="warn" size={14} />
          <span>{error}</span>
        </div>
      ) : null}
      <footer className={cx('foot-btns', footNote ? 'foot-btns--split' : null)}>
        {footNote ? <p className="field-help">{footNote}</p> : null}
        {footer}
      </footer>
    </section>
  )
}

/** The two columns of a consequence dialog, each a label with a rule and a dash list. */
export function DialogColumns({
  columns,
}: {
  columns: readonly { label: ReactNode; items: readonly ReactNode[] }[]
}) {
  return (
    <div className="dialog-cols">
      {columns.map((c, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: positional columns
        <section key={i}>
          <span className="field-label">{c.label}</span>
          <ul className="after">
            {c.items.map((it, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional items
              <li key={k}>{it}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function DialogNote({ children }: { children: ReactNode }) {
  return <p className="dialog-note">{children}</p>
}
