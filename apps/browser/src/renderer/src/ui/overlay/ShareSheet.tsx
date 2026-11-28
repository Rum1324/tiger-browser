import { useId, useMemo, useState } from 'react'
import { useNow } from '../../app/useNow'
import { changedLines } from '../../features/line-diff'
import type { ShareSheetProps } from '../../features/share'
import { formatWhen } from '../../lib/format'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Seal, sealChar } from '../components/Seal'
import { Sheet, SheetFoot, SheetSide, SideSection } from '../components/Sheet'
import { Icon } from '../icons/Icon'
import { captureNote, PagePane, pageMeta, Who } from './sheet-parts'
import { useOverlayLocale, useOverlayT } from './text'

/** Members listed before the list scrolls inside itself (DESIGN.md 15.1 item 4). */
const READER_ROWS = 4

/**
 * 「スペースに共有」 and 「新しい版を共有」 (DESIGN.md 2.6; shots 03, 03b): the exact Markdown on the
 * left; on the right, in the Space's wash, where it goes, who can read it and which companies
 * receive it, the source URL, and what happens after. ⌘↵ confirms (the engine's `confirm-sheet`).
 */
export function ShareSheet() {
  const t = useOverlayT()
  const locale = useOverlayLocale()
  const now = useNow()
  const api = useOverlaySurface('share')
  const p = api.props as ShareSheetProps
  const space = p.phase === 'idle' ? null : p.space
  const page = p.phase === 'preview' || p.phase === 'sending' ? p.page : null
  const existing = p.phase === 'preview' ? p.existing : null
  const update = !!existing
  const prevVersion = existing?.versionNumber ?? p.previous?.version ?? null
  const nextVersion = prevVersion ? prevVersion + 1 : 1
  const marks = useMemo(
    () =>
      page && p.previous?.markdown
        ? changedLines(page.markdown.split('\n'), p.previous.markdown.split('\n'))
        : undefined,
    [page, p.previous],
  )
  const changedPart =
    p.phase === 'preview' && update && prevVersion
      ? p.changed === false
        ? t('sheet.same', { version: prevVersion })
        : marks
          ? t('sheet.diff', { version: prevVersion, count: marks.length })
          : null
      : null
  const title = t(update ? 'sheet.update.title' : 'sheet.share.title')
  const readers = p.audience.readers
  const sending = p.phase === 'sending'
  const canConfirm = p.phase === 'preview'
  return (
    <Sheet
      label={t(update ? 'sheet.confirmVersion' : 'sheet.confirmShare')}
      hue={space?.hue}
      testId="share-sheet"
    >
      <PagePane
        t={t}
        mdTestId="share-preview-markdown"
        title={title}
        page={page}
        meta={page ? pageMeta(t, page, [changedPart]) : undefined}
        marks={marks}
        wasLabel={prevVersion ? t('byline.version', { version: prevVersion }) : undefined}
        reading={p.phase === 'extracting'}
        error={p.phase === 'error' ? t(p.error.key, p.error.vars) : null}
        onRetry={() => api.emit({ type: 'retry' })}
      />
      <SheetSide kind="space">
        <SideSection label={t('share.target')}>
          {update && existing ? (
            <div className="picker picker--static">
              {space ? <Seal size={28} hue={space.hue} char={sealChar(space.name)} /> : null}
              <span className="picker-text">
                <span className="picker-name">{space?.name}</span>
                <Byline
                  parts={[
                    t('pageState.stale', { version: prevVersion ?? 1 }),
                    existing.sharedBy.name,
                    formatWhen(existing.updatedAt, now, locale),
                  ]}
                />
              </span>
            </div>
          ) : (
            <SpacePicker
              current={space}
              spaces={p.audience.spaces}
              disabled={sending}
              onChoose={(spaceId) => api.emit({ type: 'space', spaceId })}
            />
          )}
        </SideSection>
        <SideSection
          label={
            readers && readers.length > READER_ROWS
              ? t('sheet.readersCount', { count: readers.length })
              : t('share.readers')
          }
        >
          {readers ? (
            <ul className={readers.length > READER_ROWS ? 'whos whos--scroll' : 'whos'}>
              {readers.map((r) => (
                <Who
                  key={r.id}
                  mark={
                    <Avatar name={r.name} avatarUrl={r.avatarUrl} size={20} me={r.me} decorative />
                  }
                  name={r.name}
                  note={t(
                    r.me ? 'sheet.you' : r.role === 'owner' ? 'members.owner' : 'members.member',
                  )}
                />
              ))}
            </ul>
          ) : null}
          <ul className="whos">
            {readers ? null : (
              <Who
                mark={
                  <span className="who-glyph">
                    <Icon name="people" />
                  </span>
                }
                name={t('sheet.membersOnly', { count: space?.memberCount ?? 0 })}
                note={t('members.member')}
              />
            )}
            <Who
              mark={<Seal size={20} ai />}
              name={t('share.server')}
              note={t('share.server.note')}
            />
            {p.audience.companies.length ? (
              <Who
                mark={
                  <span className="who-glyph">
                    <Icon name="exportOut" />
                  </span>
                }
                name={p.audience.companies.join('・')}
                note={t('share.providers.note')}
              />
            ) : null}
          </ul>
          <p className="side-note">
            {t('sheet.later')}
            <br />
            {t('sheet.perQuestion')}
          </p>
        </SideSection>
        <SideSection label={t('sheet.source')}>
          <p className="side-url">{page?.url ?? ''}</p>
        </SideSection>
        <SideSection label={t('sheet.after')}>
          <ul className="after">
            {update ? (
              <>
                <li>{t('sheet.after.version', { version: nextVersion })}</li>
                <li>{t('sheet.after.citations', { version: prevVersion ?? 1 })}</li>
                <li>{t('sheet.after.unshareAll')}</li>
              </>
            ) : (
              <>
                <li>{t('sheet.after.first')}</li>
                <li>{t('sheet.after.noAuto')}</li>
                <li>{t('sheet.after.unshare')}</li>
              </>
            )}
          </ul>
        </SideSection>
        <SheetFoot note={captureNote(t, page)}>
          <Button onClick={() => api.emit({ type: 'cancel' })}>{t('common.cancel')}</Button>
          <Button
            variant="space"
            icon="cross"
            keys={sending ? undefined : ['cmd', 'return']}
            disabled={!canConfirm}
            data-autofocus
            data-testid="share-confirm"
            onClick={() => api.emit({ type: 'confirm' })}
          >
            {sending
              ? t('share.sending')
              : t(update ? 'sheet.confirmVersion' : 'sheet.confirmShare')}
          </Button>
        </SheetFoot>
      </SheetSide>
    </Sheet>
  )
}

/**
 * 共有先: the Space the page goes to. A button that opens the list of the member's Spaces in place
 * (one overlay surface at a time, so it is not a separate menu). Choosing reads the page again.
 */
function SpacePicker({
  current,
  spaces,
  disabled,
  onChoose,
}: {
  current: ShareSheetProps['audience']['spaces'][number] | null
  spaces: ShareSheetProps['audience']['spaces']
  disabled: boolean
  onChoose(spaceId: string): void
}) {
  const t = useOverlayT()
  const [open, setOpen] = useState(false)
  const listId = useId()
  return (
    <div className="picker-wrap">
      <button
        type="button"
        className="picker"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t('sheet.chooseSpace')}
        disabled={disabled || spaces.length < 2}
        onClick={() => setOpen((o) => !o)}
      >
        {current ? <Seal size={28} hue={current.hue} char={sealChar(current.name)} /> : null}
        <span className="picker-text">
          <span className="picker-name">{current?.name}</span>
          {current ? (
            <Byline
              parts={[
                t('sheet.items', { count: current.itemCount }),
                t('sheet.membersOnly', { count: current.memberCount }),
              ]}
            />
          ) : null}
        </span>
        <Icon name="chevDown" size={14} />
      </button>
      {open ? (
        <div className="picker-list" role="listbox" id={listId} aria-label={t('share.target')}>
          {spaces.map((s) => (
            <button
              key={s.id}
              type="button"
              role="option"
              aria-selected={s.id === current?.id}
              className="picker-opt"
              onClick={() => {
                setOpen(false)
                if (s.id !== current?.id) onChoose(s.id)
              }}
            >
              <Seal size={20} hue={s.hue} char={sealChar(s.name)} />
              <span className="picker-name">{s.name}</span>
              {s.id === current?.id ? <Icon name="check" size={14} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
