import { useLocale, useT } from '../../app/context'
import { useNow } from '../../app/useNow'
import type { ExportStatus } from '../../features/export'
import { formatWhen } from '../../lib/format'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Icon } from '../icons/Icon'

/**
 * What can be done with a finished answer (DESIGN.md 5.4, 9 item 3): 「スレッドに投稿」 and
 * 「書き出す ▾」, which opens the export menu with the three exits (18a). The row is the anchor the
 * export menu and the Google popover hang from (aligned with its left edge).
 */
export function AnswerActionRow({
  anchor,
  working,
  menuOpen,
  onPost,
  onExport,
}: {
  anchor: string
  working: boolean
  menuOpen: boolean
  /** Omitted in a Space thread (the answer is already there). */
  onPost?(): void
  onExport(): void
}) {
  const t = useT()
  return (
    <div className="msg-actions" data-overlay-anchor={anchor}>
      {onPost ? (
        <Button size="sm" icon="cross" onClick={onPost}>
          {t('answer.post')}
        </Button>
      ) : null}
      <Button
        size="sm"
        icon="exportOut"
        menu
        className={menuOpen ? 'export-btn is-open' : 'export-btn'}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        disabled={working}
        onClick={onExport}
      >
        {working ? t('export.working') : t('export.title')}
      </Button>
    </div>
  )
}

/**
 * Where an answer went (10.9, 18c): a check and a sentence, the document with 「開く」, a byline. A
 * failure is the halt block of 5.4 in the same place, with 「もう一度」. Copy and file outcomes use
 * the same block. A cancelled save dialog leaves nothing.
 */
export function Outcome({
  status,
  onOpen,
  onRetry,
}: {
  status: ExportStatus
  onOpen(url: string): void
  onRetry(): void
}) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  if (status.state === 'error')
    return (
      <div className="halt outcome-halt" role="alert">
        <div className="halt-head">
          <Icon name="warn" />
          {t('export.failed')}
        </div>
        <p>{t(status.error.key, status.error.vars)}</p>
        <div className="halt-actions">
          <Button size="sm" icon="retry" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      </div>
    )
  if (status.state !== 'done') return null
  const when = formatWhen(status.at, now, locale)
  if (status.target === 'google')
    return (
      <div className="outcome" role="status">
        <div className="outcome-head">
          <Icon name="check" />
          {t('export.done')}
        </div>
        <div className="outcome-row">
          <span className="outcome-ico">
            <Icon name="doc" />
          </span>
          <span className="outcome-title">{status.title}</span>
          <Button size="sm" onClick={() => onOpen(status.url)}>
            {t('export.openDoc')}
            <Icon name="arrowRight" size={14} />
          </Button>
        </div>
        <Byline
          parts={[
            status.email ? t('export.where', { email: status.email }) : null,
            when,
            t(status.recorded ? 'export.recorded' : 'export.recordFailedPart'),
          ].filter(Boolean)}
        />
      </div>
    )
  if (status.target === 'file')
    return (
      <div className="outcome" role="status">
        <div className="outcome-head">
          <Icon name="check" />
          {t('export.saved')}
        </div>
        <div className="outcome-row">
          <span className="outcome-ico">
            <Icon name="note" />
          </span>
          <span className="outcome-title">{baseName(status.path)}</span>
        </div>
        <Byline parts={[t('export.copiedLine'), when]} />
      </div>
    )
  return (
    <div className="outcome" role="status">
      <div className="outcome-head">
        <Icon name="check" />
        {t('export.copied')}
      </div>
      <Byline parts={[t('export.copiedLine'), when]} />
    </div>
  )
}

const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path
