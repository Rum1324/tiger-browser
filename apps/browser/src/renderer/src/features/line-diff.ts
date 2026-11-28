/**
 * Which lines of a new text differ from the version the Space holds (DESIGN.md 2.6): the sheet marks
 * them with a bar and weight, and the update sheet shows the old line above its replacement. Pure.
 *
 * A longest-common-subsequence over lines; lines of `next` outside it are changed. Each run of
 * changed lines is paired, in order, with the run of old lines removed at the same place, so a line
 * edited in place shows what it was. Above `MAX_CELLS` the texts are compared line by line at the
 * same position instead (a huge page still gets marks, only less exact).
 */
export interface LineMark {
  /** 1-based line number in `next`. */
  line: number
  /** The line as the Space holds it, when this line replaced one. */
  was: string | null
}

const MAX_CELLS = 4_000_000

export function changedLines(next: readonly string[], prev: readonly string[]): LineMark[] {
  const n = next.length
  const m = prev.length
  if (n * m > MAX_CELLS) {
    const marks: LineMark[] = []
    for (let i = 0; i < n; i++)
      if (next[i] !== prev[i]) marks.push({ line: i + 1, was: prev[i] ?? null })
    return marks
  }
  // lcs[i][j] = LCS length of next[i..] and prev[j..], in one flat array.
  const w = m + 1
  const lcs = new Uint32Array((n + 1) * w)
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i * w + j] =
        next[i] === prev[j]
          ? (lcs[(i + 1) * w + j + 1] as number) + 1
          : Math.max(lcs[(i + 1) * w + j] as number, lcs[i * w + j + 1] as number)
  const marks: LineMark[] = []
  let i = 0
  let j = 0
  let removed: string[] = []
  let added: number[] = []
  const flush = () => {
    added.forEach((line, k) => {
      marks.push({ line, was: removed[k] ?? null })
    })
    removed = []
    added = []
  }
  while (i < n || j < m) {
    if (i < n && j < m && next[i] === prev[j]) {
      flush()
      i++
      j++
    } else if (
      j < m &&
      (i >= n || (lcs[i * w + j + 1] as number) >= (lcs[(i + 1) * w + j] as number))
    ) {
      removed.push(prev[j] as string)
      j++
    } else {
      added.push(i + 1)
      i++
    }
  }
  flush()
  return marks
}
