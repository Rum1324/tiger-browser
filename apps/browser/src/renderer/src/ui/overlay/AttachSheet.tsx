import { useMemo } from 'react'
import type { AttachView } from '../../features/attach'
import { changedLines } from '../../features/line-diff'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Sheet, SheetFoot, SheetSide, SideSection } from '../components/Sheet'
import { Icon } from '../icons/Icon'
import { captureNote, PagePane, pageMeta, Who } from './sheet-parts'
import { useOverlayT } from './text'

/**
 * 「この質問に添付」 (DESIGN.md 2.6; shot 09): the same door as sharing, on neutral paper entered across
 * the dashed ink line. It names the company that receives the page (the provider of the model that
 * will answer) and says only the member reads it. ↵ confirms.
 *
 * In `reconfirm` mode the member has changed to a model of another company: the sheet names the new
 * one and the pages wait until it is confirmed (15.1 item 2). Cancelling takes them out.
 */
export function AttachSheet() {
  const t = useOverlayT()
  const api = useOverlaySurface('attach')
  const p = api.props as AttachView
  const again = p.mode === 'reconfirm'
  const page = p.page
  const held = p.held
  const marks = useMemo(
    () =>
      page && held?.markdown
        ? changedLines(page.markdown.split('\n'), held.markdown.split('\n'))
        : undefined,
    [page, held],
  )
  const extra = [
    held && marks ? t('attach.diff', { version: held.version, count: marks.length }) : null,
    again && p.pending.length > 1 ? t('attach.morePages', { count: p.pending.length - 1 }) : null,
  ]
  const company = p.company ?? t('attach.localModel')
  const canConfirm = again ? p.pending.length > 0 : p.phase === 'preview' && !p.full
  return (
    <Sheet
      label={t(again ? 'attach.reconfirm.label' : 'attach.confirmBtn')}
      hue="none"
      testId="attach-sheet"
    >
      <PagePane
        t={t}
        mdTestId="attach-preview-markdown"
        title={t(again ? 'attach.reconfirm.title' : 'attach.sheetTitle')}
        page={page}
        meta={page ? pageMeta(t, page, extra) : undefined}
        marks={marks}
        reading={p.phase === 'extracting'}
        error={p.error ? t(p.error.key, p.error.vars) : null}
      />
      <SheetSide kind="once">
        <SideSection label={t('attach.to')}>
          <div className="picker picker--static">
            <span className="who-glyph who-glyph--28">
              <Icon name="exportOut" />
            </span>
            <span className="picker-text">
              <span className="picker-name">{company}</span>
              {p.model ? <Byline parts={[t('attach.selected', { model: p.model })]} /> : null}
            </span>
          </div>
          <p className="side-note">
            {p.company
              ? t(again ? 'attach.reconfirm.note' : 'attach.toNote', { company: p.company })
              : t('provider.local')}
          </p>
        </SideSection>
        <SideSection label={t('attach.readers')}>
          <ul className="whos">
            {p.me ? (
              <Who
                mark={
                  <Avatar name={p.me.name} avatarUrl={p.me.avatarUrl} size={20} me decorative />
                }
                name={p.me.name}
                note={t('attach.onlyYou')}
              />
            ) : null}
          </ul>
          <p className="side-note">{t('attach.notSpace')}</p>
        </SideSection>
        <SideSection label={t('sheet.source')}>
          <p className="side-url">{page?.url ?? ''}</p>
        </SideSection>
        <SideSection label={t('attach.after')}>
          <ul className="after">
            <li>{t('attach.after.once')}</li>
            <li>{t('attach.after.thread')}</li>
            {held ? <li>{t('attach.after.held', { version: held.version })}</li> : null}
          </ul>
        </SideSection>
        <SheetFoot
          note={p.full && !again ? t('attach.full', { max: p.max }) : captureNote(t, page)}
        >
          <Button onClick={() => api.emit({ type: 'cancel' })}>
            {t(again ? 'attach.reconfirm.drop' : 'common.cancel')}
          </Button>
          <Button
            variant="ink"
            icon="frame"
            keys={['return']}
            disabled={!canConfirm}
            data-autofocus
            data-testid="attach-confirm"
            onClick={() => api.emit({ type: 'confirm' })}
          >
            {t('attach.confirmBtn')}
          </Button>
        </SheetFoot>
      </SheetSide>
    </Sheet>
  )
}
