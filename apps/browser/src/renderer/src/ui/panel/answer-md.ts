/**
 * The subset of Markdown an answer uses, parsed into plain blocks (no HTML is ever produced from the
 * model's text: the blocks are drawn as React elements). Paragraphs, bullet and numbered lists,
 * tables, fenced code, headings (drawn as a strong paragraph), and inline bold, code and citation
 * markers: `[n]` for a shared source, `[An]` for a page attached to the question. Pure.
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'cite'; n: number }
  | { kind: 'attach'; n: number }

export type Block =
  | { kind: 'p'; inline: Inline[]; strong?: boolean }
  | { kind: 'ul' | 'ol'; items: Inline[][]; start?: number }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][]; numeric: boolean[] }
  | { kind: 'code'; text: string }

const CITE = /\[(A?)(\d{1,3})\]/g

/** Inline Markdown: `**bold**`, `` `code` `` and citation markers. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let i = 0
  let buf = ''
  const flush = () => {
    if (buf) out.push(...splitCites(buf))
    buf = ''
  }
  while (i < text.length) {
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2)
      if (end > i + 2) {
        flush()
        out.push({ kind: 'strong', children: parseInline(text.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1)
      if (end > i + 1) {
        flush()
        out.push({ kind: 'code', text: text.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }
    buf += text[i]
    i++
  }
  flush()
  return out
}

function splitCites(text: string): Inline[] {
  const out: Inline[] = []
  let last = 0
  for (const m of text.matchAll(CITE)) {
    const at = m.index ?? 0
    if (at > last) out.push({ kind: 'text', text: text.slice(last, at) })
    out.push({ kind: m[1] ? 'attach' : 'cite', n: Number(m[2]) })
    last = at + m[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

const isRow = (l: string) => /^\s*\|.*\|\s*$/.test(l)
const isRule = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l)
const cells = (l: string) =>
  l
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
const BULLET = /^\s*[-*・]\s+(.*)$/
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/
const HEADING = /^\s{0,3}#{1,6}\s+(.*)$/
/** A table cell that is a figure: right-aligned (digits, separators, units, a citation). */
const NUMERIC = /^[-+−]?[\d,.]+\s*[%％]?[^\s]{0,3}(\s*\[A?\d{1,3}\])*$/

/** Block Markdown, line by line. */
export function parseAnswer(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let para: string[] = []
  const endPara = () => {
    if (para.length) blocks.push({ kind: 'p', inline: parseInline(para.join('')) })
    para = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (!line.trim()) {
      endPara()
      continue
    }
    if (/^\s*```/.test(line)) {
      endPara()
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i] ?? '')) body.push(lines[i++] ?? '')
      blocks.push({ kind: 'code', text: body.join('\n') })
      continue
    }
    if (isRow(line) && isRule(lines[i + 1] ?? '')) {
      endPara()
      const head = cells(line)
      const raw: string[][] = []
      i += 2
      while (i < lines.length && isRow(lines[i] ?? '')) raw.push(cells(lines[i++] ?? ''))
      i--
      const numeric = head.map(
        (_, c) => raw.length > 0 && raw.every((r) => NUMERIC.test(r[c] ?? '')),
      )
      blocks.push({
        kind: 'table',
        head: head.map(parseInline),
        rows: raw.map((r) => head.map((_, c) => parseInline(r[c] ?? ''))),
        numeric,
      })
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      endPara()
      blocks.push({ kind: 'p', inline: parseInline(heading[1] ?? ''), strong: true })
      continue
    }
    const bullet = BULLET.exec(line)
    const numbered = NUMBERED.exec(line)
    if (bullet || numbered) {
      endPara()
      const kind = bullet ? 'ul' : 'ol'
      const prev = blocks[blocks.length - 1]
      const content = parseInline((bullet ? bullet[1] : numbered?.[2]) ?? '')
      if (prev && prev.kind === kind) prev.items.push(content)
      else
        blocks.push(
          kind === 'ol'
            ? { kind, items: [content], start: Number(numbered?.[1] ?? 1) }
            : { kind, items: [content] },
        )
      continue
    }
    // A continuation line of a list item (indented) joins the item.
    const prev = blocks[blocks.length - 1]
    if (
      !para.length &&
      /^\s{2,}\S/.test(line) &&
      prev &&
      (prev.kind === 'ul' || prev.kind === 'ol')
    ) {
      prev.items[prev.items.length - 1]?.push(...parseInline(line.trim()))
      continue
    }
    para.push(
      para.length && /[A-Za-z0-9]$/.test(para[para.length - 1] ?? '')
        ? ` ${line.trim()}`
        : line.trim(),
    )
  }
  endPara()
  return blocks
}

/**
 * What stays on the chip's line after it: punctuation that never starts a line (kinsoku), and a
 * particle of up to two kana before it (「は、」「と」「です。」), as the design sets its figures.
 */
export const TRAILING_PUNCT =
  /^(?:[\u3040-\u309f]{1,2}(?=[、。，．,.!?！？：:；;）)」』】〕…]|[^\u3040-\u309f])|[\u3040-\u309f]{1,2}$)?[、。，．,.!?！？：:；;）)」』】〕…]*/
