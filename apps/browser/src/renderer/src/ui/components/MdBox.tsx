import { Fragment, useMemo } from 'react'
import type { LineMark } from '../../features/line-diff'

export interface MdBoxProps {
  /** The exact Markdown, as it is sent or as the Space holds it. */
  markdown: string
  /** Accessible name of the box. */
  label: string
  /** Lines that differ from the version the Space holds (2 px bar, weight 600). */
  marks?: readonly LineMark[]
  /** Show the old line above its replacement, labelled with this text (「第2版」, 03b). */
  wasLabel?: string
}

/** Lines per rendering window (DESIGN.md 15.1 item 5). */
export const MD_WINDOW = 200

/**
 * `.md` (DESIGN.md 2.6, 5.5): the numbered Markdown in mono on paper-2, scrolling inside itself.
 * Long texts are drawn in windows of 200 lines that the browser lays out only when they scroll into
 * view (`content-visibility`), so a 600,000-character page stays responsive. Text can be selected.
 */
export function MdBox({
  markdown,
  label,
  marks,
  wasLabel,
  testId,
}: MdBoxProps & { testId?: string }) {
  const lines = useMemo(() => markdown.split('\n'), [markdown])
  const byLine = useMemo(() => new Map((marks ?? []).map((m) => [m.line, m])), [marks])
  const windows: string[][] = []
  for (let i = 0; i < lines.length; i += MD_WINDOW) windows.push(lines.slice(i, i + MD_WINDOW))
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the box scrolls; the keyboard must reach it
    <div className="md" role="document" aria-label={label} tabIndex={0} data-testid={testId}>
      {windows.map((win, w) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: windows are positional
          key={w}
          className="md-win"
          style={{ containIntrinsicBlockSize: `auto ${win.length * 18}px` }}
        >
          {win.map((text, k) => {
            const n = w * MD_WINDOW + k + 1
            const mark = byLine.get(n)
            return (
              <Fragment key={n}>
                {mark && wasLabel && mark.was !== null ? (
                  <div className="md-line md-line--old">
                    <span className="md-no">{wasLabel}</span>
                    <span className="md-text">{mark.was || ' '}</span>
                  </div>
                ) : null}
                <div className={mark ? 'md-line md-line--diff' : 'md-line'}>
                  <span className="md-no">{n}</span>
                  <span className="md-text">{text || ' '}</span>
                </div>
              </Fragment>
            )
          })}
        </div>
      ))}
    </div>
  )
}
