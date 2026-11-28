import type { ReactNode } from 'react'
import { cx } from '../cx'

/**
 * The Space's voice (DESIGN.md 7, 15.4 item 19): AI answers in Mincho 15/500, line height 1.8,
 * ragged-right with `line-break: strict` and phrase breaks. Tables and code inside stay Gothic or mono.
 */
export function Voice({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('voice', className)}>{children}</div>
}
