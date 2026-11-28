import type { ShareLocation } from '@tiger/client'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocale, useServices, useT } from '../../app/context'
import type { Surface } from '../../app/router'
import { useSurface } from '../../app/surface'
import { useNow } from '../../app/useNow'
import { useNotice } from '../../features/notice'
import { useOmnibox } from '../../features/omnibox'
import { type PageShareState, usePageShare, usePageShareActions } from '../../features/page-share'
import { usePermissionPrompts } from '../../features/permissions'
import { presentSharedPageMenu, reopenPermission } from '../../features/presenters'
import { useSpaces } from '../../features/spaces'
import { useTabs } from '../../features/tabs'
import { canUnshare, presentUnshare } from '../../features/unshare'
import type { Translate } from '../../i18n'
import { formatWhen, urlParts } from '../../lib/format'
import { useStore } from '../../lib/store'
import { Byline } from '../components/Byline'
import { Notice } from '../components/Notice'
import { Seal, sealChar } from '../components/Seal'
import { useServerConnection } from '../../features/connection'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'
import { permissionIcon } from '../overlay/PermissionPopover'

/**
 * The capsule (DESIGN.md 5.2, U-M2): where the page is (left: the URL only, the registrable domain in
 * ink 600, the rest in the Space's second ink, fading on the right) and who can read it (right: the
 * state cluster of 2.2). The address field is a real input laid over the drawn URL: a click or ⌘L
 * edits it, and the full URL is its accessible value. The notice is drawn here too (15.3 item 13).
 */
export function Capsule() {
  const t = useT()
  const omnibox = useOmnibox()
  const services = useServices()
  const asking = usePermissionPrompts().current
  const { surface } = useSurface()
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const tabs = useTabs()
  const { current: space } = useSpaces()
  useEffect(() => {
    if (omnibox.focusRequest > 0) {
      input.current?.focus()
      input.current?.select()
    }
  }, [omnibox.focusRequest])
  const itemTitle = useStore(services.client.items.store, (s) =>
    surface.name === 'item' ? (s.items.find((i) => i.id === surface.itemId)?.title ?? null) : null,
  )
  const where = whereText(surface, tabs.activeTab?.url ?? '', space?.name ?? null, t, itemTitle)
  const showDrawn = !focused && where.kind !== 'empty'
  return (
    <div className={cx('capsule', focused && 'is-focus')} data-overlay-anchor="address">
      <div className="where">
        {asking && !focused ? (
          <button
            type="button"
            className="url-perm"
            data-testid="url-perm"
            aria-label={t('permission.waiting')}
            title={t(`permission.request.${asking.permission}`)}
            onClick={() => reopenPermission(services, asking.requestId)}
          >
            <Icon name={permissionIcon(asking.permission)} size={14} />
            <i />
          </button>
        ) : null}
        {showDrawn ? <DrawnUrl where={where} /> : null}
        <input
          ref={input}
          className={cx('url-input', showDrawn && 'is-under')}
          data-testid="address"
          aria-label={t('address.label')}
          placeholder={showDrawn ? undefined : t('address.placeholder')}
          value={focused ? omnibox.text : where.kind === 'url' ? where.url : ''}
          spellCheck={false}
          autoComplete="off"
          onFocus={(e) => {
            setFocused(true)
            omnibox.begin()
            requestAnimationFrame(() => e.target.select())
          }}
          onBlur={() => {
            setFocused(false)
            omnibox.end()
          }}
          onChange={(e) => omnibox.setText(e.target.value)}
          onKeyDown={(e) => {
            if (omnibox.handleKey(e.key, { alt: e.altKey, meta: e.metaKey, ctrl: e.ctrlKey }))
              e.preventDefault()
            if (e.key === 'Enter' || e.key === 'Escape') input.current?.blur()
          }}
        />
      </div>
      <CapsuleNotice />
      <StateCluster />
    </div>
  )
}

type Where =
  | { kind: 'empty' }
  | { kind: 'url'; url: string; parts: ReturnType<typeof urlParts> }
  | { kind: 'internal'; place: string; detail: string | null }

function whereText(
  surface: Surface,
  url: string,
  spaceName: string | null,
  t: Translate,
  itemTitle: string | null = null,
): Where {
  switch (surface.name) {
    case 'new-tab':
      return { kind: 'empty' }
    case 'first-run':
      return { kind: 'internal', place: 'Tiger', detail: t('firstRun.place') }
    case 'sign-in':
      return { kind: 'internal', place: 'Tiger', detail: t('signIn.place') }
    case 'settings':
      return { kind: 'internal', place: 'Tiger', detail: t('settings.title') }
    case 'space-home':
      return {
        kind: 'internal',
        place: spaceName ?? '',
        detail: t(
          surface.section === 'members'
            ? 'home.members'
            : surface.section === 'activity'
              ? 'home.activity'
              : 'home.title',
        ),
      }
    case 'item':
      // 「資金調達 2027 / 台帳 / 投資家向けピッチ v3」 (11.17)
      return {
        kind: 'internal',
        place: spaceName ?? '',
        detail: itemTitle ? `${t('home.ledger')} / ${itemTitle}` : t('home.ledger'),
      }
    default:
      return url ? { kind: 'url', url, parts: urlParts(url) } : { kind: 'empty' }
  }
}

function DrawnUrl({ where }: { where: Where }) {
  if (where.kind === 'internal')
    return (
      <span className="url" aria-hidden="true">
        <span className="url-domain">{where.place}</span>
        {where.detail ? <span className="url-path">{` / ${where.detail}`}</span> : null}
      </span>
    )
  if (where.kind !== 'url') return null
  const p = where.parts
  return (
    <span className="url" aria-hidden="true">
      {p ? (
        <>
          <span className="url-sub">{p.sub}</span>
          <span className="url-domain">{p.domain}</span>
          <span className="url-path">{p.rest}</span>
        </>
      ) : (
        <span className="url-path">{where.url}</span>
      )}
    </span>
  )
}

/** The notice, in capsule pixels: never over the page, never in the overlay (15.3 item 13). */
function CapsuleNotice() {
  const t = useT()
  const notice = useNotice()
  const n = notice.current
  if (!n) return null
  return (
    <Notice
      key={n.id}
      className="notice--capsule"
      icon={n.action ? 'download' : 'warn'}
      title={t(n.notice.key, n.notice.vars)}
      detail={typeof n.notice.vars?.name === 'string' ? n.notice.vars.name : undefined}
      action={n.action ? { label: t('notice.open'), onAct: notice.act } : undefined}
      closeLabel={t('common.close')}
      onClose={notice.dismiss}
    />
  )
}

/** The page-problem surface keeps the URL's state, gives up its actions and says why (20c, 20d). */
function problemNote(surface: Surface): 'noPage' | 'stopped' | null {
  if (surface.name !== 'page-problem') return null
  return surface.problem.kind === 'crashed' ? 'stopped' : 'noPage'
}

/** The state cluster (DESIGN.md 2.2, 5.2): mark, label, byline, then a chevron or one action. */
export function StateCluster() {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const services = useServices()
  const share = usePageShare()
  const actions = usePageShareActions()
  const { surface, go } = useSurface()
  const { current: space } = useSpaces()
  const note = problemNote(surface)
  const overlayOpen = useStore(services.overlay.store, (o) => o.open?.surface ?? null)
  const checkedAt = useStore(services.pageShare.store, (m) => m.checkedAt)
  const attach = share.attached ? (
    <span className="st-attach">
      <Icon name="frame" />
      {t('pageState.attached')}
      <button
        type="button"
        className="st-x"
        aria-label={t('pageState.detach')}
        title={t('pageState.detach')}
        onClick={actions.detach}
      >
        <Icon name="close" size={12} weight={1.25} />
      </button>
    </span>
  ) : null
  const conn = useServerConnection()
  const act = (
    label: string,
    onClick: () => void,
    opts: { solid?: boolean; icon?: IconName } = {},
  ) =>
    note ? null : (
      <button
        type="button"
        className={cx('st-act', opts.solid && 'st-act--solid')}
        // Sharing needs the server: off while it cannot be reached; the tooltip says why (20b).
        disabled={conn.down && opts.icon !== 'retry'}
        title={conn.down && opts.icon !== 'retry' ? t('connection.panel') : undefined}
        data-testid={opts.icon === 'retry' ? 'page-state-retry' : 'share-begin'}
        onClick={onClick}
      >
        <Icon name={opts.icon ?? 'cross'} size={14} />
        {label}
      </button>
    )
  // Menus and popovers behind the state open under its button, right edges aligned (5.5, 10.5).
  const wrap = (cls: string, body: ReactNode, state: string, anchorOnButton = false) => (
    <>
      <span className="capsule-rule" />
      <span
        className={cx('st', cls)}
        data-testid="page-state"
        data-state={state}
        data-overlay-anchor={anchorOnButton ? undefined : 'page-state'}
      >
        {attach}
        {body}
      </span>
    </>
  )

  if (surface.name === 'space-home' || surface.name === 'item') {
    if (!space) return null
    return wrap(
      'st--fresh',
      <span className="st-main">
        <Seal size={20} hue={space.hue} char={sealChar(space.name)} />
        <span className="st-label">{t('pageState.members', { count: space.memberCount })}</span>
      </span>,
      'home',
    )
  }
  if (surface.name !== 'page' && surface.name !== 'page-problem') {
    if (share.state === 'private' || services.engine.tabs.getState().value?.privateWindow)
      return wrap('st--blocked', <PrivateMain t={t} />, 'private')
    return null
  }

  const s = share as PageShareState
  // The menu behind 「共有中」 (10.5, 15.2 item 9), for a page the Space holds (fresh or stale).
  const openMenu = (location: ShareLocation, stale: boolean) => {
    const at = s.tabId ? checkedAt[`${s.tabId}|${location.urlKey}`] : undefined
    void presentSharedPageMenu(services, {
      stale,
      canUnshare: canUnshare(services.client, {
        sharedBy: location.sharedBy,
        spaceId: location.spaceId,
      }),
      checkedMinutesAgo: at === undefined ? null : Math.floor((Date.now() - at) / 60_000),
    }).then((choice) => {
      if (choice === 'open-item') go({ name: 'item', itemId: location.itemId })
      else if (choice === 'share-version') void actions.share()
      else if (choice === 'ledger') go({ name: 'space-home', section: 'items' })
      else if (choice === 'check') void actions.checkStale()
      else if (choice === 'unshare')
        void presentUnshare(services.client, services.overlay, location.itemId)
    })
  }
  // 「共有しています…」 until the server answers; a send cannot be cancelled (6.1).
  if (s.sharing === 'sending')
    return wrap(
      'st--local',
      <span className="st-main">
        <span className="st-label st-label--quiet">{t('share.sending')}</span>
      </span>,
      'sending',
    )
  switch (s.state) {
    case 'none':
      return null
    case 'private':
      return wrap('st--blocked', <PrivateMain t={t} />, 'private')
    case 'blocked':
      return wrap(
        'st--blocked',
        <button
          type="button"
          className={cx('st-main', overlayOpen === 'blocked-reason' && 'is-open')}
          data-overlay-anchor="page-state"
          aria-label={t('pageState.blockedWhy')}
          aria-expanded={overlayOpen === 'blocked-reason'}
          aria-haspopup="dialog"
          onClick={() => void actions.showBlockedReason()}
        >
          <span className="st-glyph">
            <Icon name="lock" />
          </span>
          <span className="st-label">{t('pageState.blocked')}</span>
          {s.reason ? <span className="byline">{t(`blocked.${s.reason}`)}</span> : null}
          <Icon name="chevDown" size={14} className="st-chev" />
        </button>,
        'blocked',
        true,
      )
    case 'local':
      return wrap(
        'st--local',
        <>
          <span className="st-main">
            <span className="st-glyph">
              <Icon name="laptop" />
            </span>
            <span className="st-label">{t('pageState.local')}</span>
            {note ? (
              <span className="byline">
                {t(note === 'stopped' ? 'pageState.stopped' : 'pageState.noPage')}
              </span>
            ) : s.why === 'signed-out' ? (
              <span className="byline">{t('pageState.signInToShare')}</span>
            ) : null}
          </span>
          {s.canShare && !share.attached
            ? act(t('pageState.shareAction'), () => void actions.share())
            : null}
        </>,
        'local',
      )
    case 'pending':
      return wrap(
        'st--local',
        <span className="st-main">
          <span className="st-label st-label--quiet">{t('pageState.pending')}</span>
        </span>,
        'pending',
      )
    case 'error':
      return wrap(
        'st--local',
        <>
          <span className="st-main">
            <span className="st-label st-label--quiet">{t('pageState.error')}</span>
          </span>
          {act(t('pageState.retry'), () => void actions.retry(), { icon: 'retry' })}
        </>,
        'error',
      )
    case 'fresh': {
      const by = s.location.sharedBy.name
      return wrap(
        'st--fresh',
        <button
          type="button"
          className={cx('st-main', overlayOpen === 'menu' && 'is-open')}
          data-overlay-anchor="page-state"
          aria-label={t('pageState.label')}
          aria-haspopup="menu"
          onClick={() => openMenu(s.location, false)}
        >
          <Seal size={20} hue={s.space.hue} char={sealChar(s.space.name)} />
          <span className="st-label">{t('pageState.fresh')}</span>
          {share.attached ? null : (
            <Byline
              parts={[
                note ? t(note === 'stopped' ? 'pageState.stopped' : 'pageState.noPage') : by,
                note ? null : t('byline.version', { version: s.location.versionNumber }),
                note ? null : formatWhen(s.location.updatedAt, now, locale),
              ]}
            />
          )}
          <Icon name="chevDown" size={14} className="st-chev" />
        </button>,
        'fresh',
        true,
      )
    }
    case 'stale':
      return wrap(
        'st--stale',
        <>
          <button
            type="button"
            className={cx('st-main', overlayOpen === 'menu' && 'is-open')}
            data-overlay-anchor="page-state"
            aria-label={t('pageState.label')}
            aria-haspopup="menu"
            onClick={() => openMenu(s.location, true)}
          >
            <Seal size={20} hue={s.space.hue} char={sealChar(s.space.name)} hollow />
            <span className="st-label">
              {t('pageState.stale', { version: s.location.versionNumber })}
            </span>
            {share.attached ? null : (
              <span className="byline">
                {t(note === 'stopped' ? 'pageState.stopped' : 'pageState.staleNote')}
              </span>
            )}
          </button>
          {act(t('pageState.shareNewVersion'), () => void actions.share(), { solid: true })}
        </>,
        'stale',
        true,
      )
    case 'elsewhere': {
      const other = s.spaces[0]
      const loc = s.locations[0]
      return wrap(
        'st--else',
        <>
          <span className="st-main">
            {other ? <Seal size={20} hue={other.hue} char={sealChar(other.name)} /> : null}
            <span className="st-label">
              {t('pageState.elsewhere', { space: other?.name ?? '' })}
            </span>
            {loc && !share.attached ? (
              <Byline
                parts={[
                  loc.sharedBy.name,
                  t('byline.version', { version: loc.versionNumber }),
                  formatWhen(loc.updatedAt, now, locale),
                ]}
              />
            ) : null}
          </span>
          {act(t('pageState.shareHereToo'), () => void actions.share())}
        </>,
        'elsewhere',
      )
    }
    case 'just-shared': {
      const label =
        s.outcome === 'version'
          ? t('pageState.justSharedVersionOutcome')
          : s.outcome === 'unchanged'
            ? t('pageState.unchanged')
            : t('pageState.justShared')
      return wrap(
        'st--fresh',
        <>
          <span className="st-main">
            {space ? <Seal size={20} hue={space.hue} char={sealChar(space.name)} /> : null}
            <span className="st-label">{label}</span>
            {s.outcome === 'unchanged' || share.attached ? null : (
              <Byline
                parts={[
                  s.item.sharedBy.name,
                  t('byline.version', { version: s.item.currentVersion.number }),
                  formatWhen(s.item.updatedAt, now, locale),
                ]}
              />
            )}
          </span>
          {s.canUndo ? (
            <button
              type="button"
              className="st-act st-act--quiet"
              onClick={() => void actions.undo()}
            >
              <Icon name="undo" size={14} />
              {t('pageState.undo')}
            </button>
          ) : null}
        </>,
        'just-shared',
      )
    }
  }
}

function PrivateMain({ t }: { t: Translate }) {
  return (
    <span className="st-main">
      <span className="st-glyph">
        <Icon name="glasses" />
      </span>
      <span className="st-label">{t('pageState.private')}</span>
      <span className="byline">{t('pageState.privateNote')}</span>
    </span>
  )
}
