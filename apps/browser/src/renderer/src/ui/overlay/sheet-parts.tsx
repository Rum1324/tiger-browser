import type { ExtractedPage, SourceType } from '@tiger/shared'
import type { ReactNode } from 'react'
import type { LineMark } from '../../features/line-diff'
import type { Translate, UiKey } from '../../i18n'
import { formatTime } from '../../lib/format'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { MdBox } from '../components/MdBox'
import { SheetMain } from '../components/Sheet'
import { Icon } from '../icons/Icon'

/** What the extractor of each source type leaves out (DESIGN.md 2.6 「送らないもの」). */
export function omitKey(type: SourceType): UiKey {
  switch (type) {
    case 'google-sheet':
      return 'sheet.omit.google-sheet'
    case 'google-doc':
      return 'sheet.omit.google-doc'
    case 'google-slides':
      return 'sheet.omit.google-slides'
    case 'pdf':
      return 'sheet.omit.pdf'
    default:
      return 'sheet.omit.web'
  }
}

/** `Markdown 18行・478文字・google-sheets-export@1で取得`, then what the caller adds. */
export function pageMeta(t: Translate, page: ExtractedPage, extra: ReactNode[] = []): ReactNode {
  const lines = page.markdown.split('\n').length
  return (
    <Byline
      className="sheet-meta"
      parts={[
        t('sheet.lines', { lines: lines.toLocaleString() }),
        t('share.chars', { count: page.charCount.toLocaleString() }),
        t('sheet.readBy', { extractor: page.extractor }),
        ...extra,
        page.truncated ? t('sheet.truncated') : null,
      ]}
    />
  )
}

/** 「14:36に読み取った内容を、そのまま送ります。」 */
export function captureNote(t: Translate, page: ExtractedPage | null): ReactNode {
  return page ? t('sheet.foot', { time: formatTime(page.capturedAt) }) : null
}

/**
 * The left column of a sheet in each phase: reading the page, the exact Markdown with the
 * 「送らないもの」 line, or the capture failure with 「もう一度読み取る」 (DESIGN.md 15, not drawn).
 */
export function PagePane({
  t,
  title,
  page,
  meta,
  marks,
  wasLabel,
  reading,
  error,
  onRetry,
  mdTestId,
}: {
  t: Translate
  title: string
  page: ExtractedPage | null
  meta?: ReactNode
  marks?: readonly LineMark[]
  wasLabel?: string
  reading: boolean
  error: string | null
  onRetry?(): void
  mdTestId?: string
}) {
  if (page)
    return (
      <SheetMain title={title} sub={meta ?? pageMeta(t, page)}>
        <MdBox
          markdown={page.markdown}
          label={t('sheet.md')}
          marks={marks}
          wasLabel={wasLabel}
          testId={mdTestId}
        />
        <p className="omit">
          <Icon name="eyeOff" size={14} />
          <span>{t(omitKey(page.sourceType))}</span>
        </p>
      </SheetMain>
    )
  return (
    <SheetMain title={title} sub={reading ? t('share.extracting') : undefined}>
      <div className="md md--state" aria-busy={reading}>
        {error ? (
          <div className="sheet-error" role="alert">
            <Icon name="warn" size={16} />
            <p>{error}</p>
            {onRetry ? (
              <Button size="sm" icon="retry" onClick={onRetry} data-autofocus>
                {t('sheet.retry')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </SheetMain>
  )
}

/** One row of 「読める人と送り先」: a mark, a name, a note at the right. */
export function Who({ mark, name, note }: { mark: ReactNode; name: ReactNode; note: ReactNode }) {
  return (
    <li className="who">
      {mark}
      <span className="who-name">{name}</span>
      <span className="who-note">{note}</span>
    </li>
  )
}

/** The line under an item's stored text: what members and the AI do not read (11.17). */
export function itemOnlyKey(type: SourceType): UiKey {
  switch (type) {
    case 'google-sheet':
      return 'item.only.google-sheet'
    case 'google-doc':
    case 'google-slides':
      return 'item.only'
    case 'pdf':
      return 'item.only.pdf'
    default:
      return 'item.only.web'
  }
}
