import type { Citation } from '@tiger/shared'
import { Fragment, type ReactNode } from 'react'
import { useT } from '../../app/context'
import type { Translate } from '../../i18n'
import { AttachCite, Cite } from '../components/Cite'
import { Voice } from '../components/Voice'
import { type Block, type Inline, parseAnswer, TRAILING_PUNCT } from './answer-md'

interface Ctx {
  t: Translate
  citations: readonly Citation[]
  onCite?(c: Citation): void
}

function chip(tk: Inline, ctx: Ctx, key: string): ReactNode {
  if (tk.kind === 'attach') return <AttachCite key={key}>{ctx.t('ask.attachmentChip')}</AttachCite>
  if (tk.kind !== 'cite') return null
  const c = ctx.citations.find((x) => x.n === tk.n) ?? null
  const gone = c ? !c.available : false
  return (
    <Cite
      key={key}
      n={tk.n}
      gone={gone}
      label={ctx.t(gone ? 'ask.citationGone' : 'ask.citation', { n: tk.n })}
      onOpen={c?.available && ctx.onCite ? () => ctx.onCite?.(c) : undefined}
    />
  )
}

const isChip = (tk: Inline | undefined) => tk?.kind === 'cite' || tk?.kind === 'attach'

/**
 * Inline content. A citation chip is kept with the two characters before it and the punctuation
 * after it in one no-wrap span (DESIGN.md 15.4 item 19), so it never starts a line.
 */
export function renderInline(input: readonly Inline[], ctx: Ctx, prefix = 'i'): ReactNode[] {
  const tokens = [...input]
  const out: ReactNode[] = []
  let text = ''
  const flush = () => {
    if (text) out.push(text)
    text = ''
  }
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i] as Inline
    if (tk.kind === 'text') {
      text += tk.text
      continue
    }
    if (tk.kind === 'strong') {
      flush()
      out.push(<b key={`${prefix}${i}`}>{renderInline(tk.children, ctx, `${prefix}${i}.`)}</b>)
      continue
    }
    if (tk.kind === 'code') {
      flush()
      out.push(<code key={`${prefix}${i}`}>{tk.text}</code>)
      continue
    }
    const chars = [...text]
    const head = chars.slice(0, -2).join('')
    const lead = chars.slice(-2).join('')
    if (head) out.push(head)
    text = ''
    const chips = [chip(tk, ctx, `${prefix}${i}c`)]
    while (isChip(tokens[i + 1])) {
      i++
      chips.push(chip(tokens[i] as Inline, ctx, `${prefix}${i}c`))
    }
    let punct = ''
    const next = tokens[i + 1]
    if (next?.kind === 'text') {
      const m = TRAILING_PUNCT.exec(next.text)
      if (m) {
        punct = m[0]
        tokens[i + 1] = { kind: 'text', text: next.text.slice(punct.length) }
      }
    }
    out.push(
      <span className="nb" key={`${prefix}${i}`}>
        {lead}
        {chips}
        {punct}
      </span>,
    )
  }
  flush()
  return out
}

function renderBlock(b: Block, ctx: Ctx, key: number, caret: ReactNode): ReactNode {
  switch (b.kind) {
    case 'p':
      return (
        <p key={key}>
          {b.strong ? <b>{renderInline(b.inline, ctx)}</b> : renderInline(b.inline, ctx)}
          {caret}
        </p>
      )
    case 'ul':
    case 'ol': {
      const items = b.items.map((it, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: list items are positional
        <li key={n}>
          {renderInline(it, ctx, `l${n}.`)}
          {n === b.items.length - 1 ? caret : null}
        </li>
      ))
      return b.kind === 'ul' ? (
        <ul key={key}>{items}</ul>
      ) : (
        <ol key={key} start={b.start}>
          {items}
        </ol>
      )
    }
    case 'table':
      return (
        <Fragment key={key}>
          <table>
            <thead>
              <tr>
                {b.head.map((h, c) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
                  <th key={c} className={b.numeric[c] ? 'num' : undefined}>
                    {renderInline(h, ctx, `h${c}.`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, n) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
                <tr key={n}>
                  {r.map((cell, c) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
                    <td key={c} className={b.numeric[c] ? 'num' : undefined}>
                      {renderInline(cell, ctx, `r${n}.${c}.`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {caret}
        </Fragment>
      )
    case 'code':
      return (
        <Fragment key={key}>
          <pre className="voice-code">
            <code>{b.text}</code>
          </pre>
          {caret}
        </Fragment>
      )
  }
}

export interface AnswerProps {
  text: string
  citations: readonly Citation[]
  onCite?(c: Citation): void
  /** Still streaming: a still caret after the last character (no blink: DESIGN.md 6.5). */
  caret?: boolean
  className?: string
  testId?: string
}

/**
 * An answer in the Space's voice (Mincho, ragged-right per DESIGN.md 15.4 item 19), with its
 * citation chips. `t` is passed so the overlay view (the thread sheet) can draw answers too.
 */
export function AnswerBody({
  t,
  text,
  citations,
  onCite,
  caret,
  className,
  testId,
}: AnswerProps & { t: Translate }) {
  const blocks = parseAnswer(text)
  const ctx: Ctx = { t, citations, onCite }
  const mark = caret ? <span className="caret" aria-hidden="true" /> : null
  if (!blocks.length)
    return caret ? (
      <Voice className={className} testId={testId}>
        <p>{mark}</p>
      </Voice>
    ) : null
  return (
    <Voice className={className} testId={testId}>
      {blocks.map((b, i) => renderBlock(b, ctx, i, i === blocks.length - 1 ? mark : null))}
    </Voice>
  )
}

/** An answer in the main view (the panel, the Space thread). */
export function Answer(props: AnswerProps) {
  const t = useT()
  return <AnswerBody t={t} {...props} />
}
