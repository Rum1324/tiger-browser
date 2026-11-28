import type { ReactNode } from 'react'
import { cx } from '../cx'

export interface CiteProps {
  n: number
  /** The source was unshared: no wash, struck digit (2.5, 11b). */
  gone?: boolean
  label: string
  onOpen?(): void
}

/**
 * `.cite` (DESIGN.md 5.4): the number of a source in the answer, in the Space's wash. 16 × 16 min,
 * a 28 px target by `::after`.
 */
export function Cite({ n, gone, label, onOpen }: CiteProps) {
  return (
    <button
      type="button"
      className={cx('cite', gone && 'cite--gone')}
      aria-label={label}
      onClick={onOpen}
    >
      {n}
    </button>
  )
}

/** 「添付」: the chip of an attached page, dashed ink (not a Space). */
export function AttachCite({ children }: { children: ReactNode }) {
  return <span className="cite cite--attach">{children}</span>
}

/**
 * Keeps a citation chip with the two characters before it and the punctuation after it on one line
 * (15.4 item 19): `<CiteRun text="SAM 1,400億円" tail="は、">{chip}</CiteRun>`.
 */
export function CiteRun({
  text,
  tail = '',
  children,
}: {
  text: string
  tail?: string
  children: ReactNode
}) {
  const chars = [...text]
  return (
    <>
      {chars.slice(0, -2).join('')}
      <span className="nb">
        {chars.slice(-2).join('')}
        {children}
        {tail}
      </span>
    </>
  )
}
