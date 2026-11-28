import type { Space } from '@tiger/shared'
import { useT } from '../../app/context'
import { formatTime } from '../../lib/format'
import type { PageShareState } from '../../features/page-share'
import { Button, IconButton } from '../components/Button'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'

export interface LedgerProps {
  space: Space | null
  folded: boolean
  onFold(folded: boolean): void
  sharedCount: number
  /** How many members shared what the Space holds. */
  sharers: number
  /** The active tab's page. */
  page: PageShareState
  /** When the attached copy of this page was read (ExtractedPage.capturedAt). */
  attachedAt: string | null
  attachmentCount: number
  /** Tabs of this window other than the active one: never read. */
  otherTabs: number
  onOpenShared(): void
  onAttach(): void
  onDetach(): void
}

/**
 * What the AI reads for the next question (DESIGN.md 5.4, C-M6, 15.1 item 6). Expanded: a header
 * and three 28 px rows (the Space's items, this page, the other tabs); folded after the first
 * question: one line with the counts. The row for the current page uses the outline document glyph;
 * the dashed square appears only when the page is attached.
 */
export function Ledger(p: LedgerProps) {
  const t = useT()
  const label = t('ask.ledger.title')
  const seal = (size: 16 | 20) =>
    p.space ? <Seal size={size} hue={p.space.hue} char={sealChar(p.space.name)} /> : null
  if (p.folded)
    return (
      <section className="ledger ledger--line" aria-label={label}>
        <button
          type="button"
          className="ledger-row"
          aria-expanded={false}
          data-testid="ledger-fold"
          onClick={() => p.onFold(false)}
        >
          <span className="ledger-sum">
            {t('ask.ledger.sum')}
            {seal(16)}
            <b>{t('ask.ledger.sharedShort', { count: p.sharedCount })}</b>
            {p.attachmentCount ? (
              <>
                <span className="ledger-plus">＋</span>
                <Icon name="frame" />
                <b>{t('ask.ledger.attachedCount', { count: p.attachmentCount })}</b>
                {t('ask.ledger.thisQuestion')}
              </>
            ) : null}
          </span>
          <Icon name="chevDown" size={14} />
        </button>
      </section>
    )
  return (
    <section className="ledger" aria-label={label}>
      <header className="ledger-head">
        <span>{label}</span>
        <IconButton
          icon="chevDown"
          iconSize={14}
          paper
          label={t('ask.ledger.fold')}
          aria-expanded
          data-testid="ledger-fold"
          onClick={() => p.onFold(true)}
        />
      </header>
      <button type="button" className="ledger-row" onClick={p.onOpenShared}>
        <span className="ledger-ico">{seal(20)}</span>
        <span className="ledger-what">
          <b>{t('ask.ledger.shared', { count: p.sharedCount })}</b>
        </span>
        <span className="ledger-note">{t('ask.ledger.sharers', { count: p.sharers })}</span>
        <Icon name="chevRight" size={14} />
      </button>
      <PageRow {...p} />
      <div className="ledger-row ledger-row--off">
        <span className="ledger-ico">
          <Icon name="laptop" />
        </span>
        <span className="ledger-what">{t('ask.ledger.others', { count: p.otherTabs })}</span>
        <span className="ledger-note">{t('ask.ledger.unread')}</span>
      </div>
    </section>
  )
}

function PageRow(p: LedgerProps) {
  const t = useT()
  const page = p.page
  const what = t('ask.ledger.page')
  if (page.attached)
    return (
      <div className="ledger-row ledger-row--attached">
        <span className="ledger-ico">
          <Icon name="frame" />
        </span>
        <span className="ledger-what">
          <b>{t('ask.ledger.pageAttached')}</b>
        </span>
        <span className="ledger-note">
          {p.attachedAt
            ? t('ask.ledger.readAt', { time: formatTime(p.attachedAt) })
            : t('ask.ledger.thisQuestionOnly')}
        </span>
        <Button size="sm" variant="quiet" onClick={p.onDetach}>
          {t('ask.ledger.detach')}
        </Button>
      </div>
    )
  const row = (note: string, opts: { off?: boolean; icon?: 'doc' | 'lock'; button?: boolean }) => (
    <div className={opts.off ? 'ledger-row ledger-row--off' : 'ledger-row'}>
      <span className="ledger-ico">
        <Icon name={opts.icon ?? 'doc'} />
      </span>
      <span className="ledger-what">{what}</span>
      <span className="ledger-note">{note}</span>
      {opts.button ? (
        <Button size="sm" variant="line" onClick={p.onAttach}>
          {t('ask.ledger.attach')}
        </Button>
      ) : null}
    </div>
  )
  switch (page.state) {
    case 'fresh':
    case 'just-shared':
      return row(t('ask.ledger.fresh'), {})
    case 'stale':
      return row(t('ask.ledger.stale'), { button: true })
    case 'local':
    case 'elsewhere':
      return row(t('ask.ledger.notAttached'), { button: page.state === 'elsewhere' || page.canShare })
    case 'blocked':
      return row(page.reason ? t(`blocked.${page.reason}`) : t('pageState.blocked'), {
        off: true,
        icon: 'lock',
      })
    case 'pending':
      return row(t('pageState.pending'), { off: true })
    case 'error':
      return row(t('pageState.unknown'), { off: true })
    default:
      return row(t('ask.ledger.noPage'), { off: true })
  }
}
