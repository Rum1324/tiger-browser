import { useRef, useState } from 'react'
import { useLocale, useServices, useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import { useNow } from '../../app/useNow'
import { useServerConnection } from '../../features/connection'
import { presentCreateSpace, presentSpaceMenu } from '../../features/presenters'
import { type SidebarTab, type SidebarView, useSidebar } from '../../features/sidebar'
import { useOpenTab, useTabs } from '../../features/tabs'
import { useEffectiveLayout } from '../../layout/regions'
import { familyName, formatTime, formatWhen, hostOf } from '../../lib/format'
import { Avatar } from '../components/Avatar'
import { IconButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { Favicon } from '../components/Favicon'
import { Keys } from '../components/Keys'
import { Seal, sealChar } from '../components/Seal'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'
import { sourceIcon } from '../source'
import { Rail } from './Rail'
import { TabMarks, tabTitle } from './TabRow'

/**
 * The sidebar (DESIGN.md 2.4, 5.1): the Space header, the shelf of what the Space holds, the pocket
 * of this Mac's tabs with the pinned row, and the footer of Space seals. A private window has no
 * Space: a neutral header, the window's tabs and one line in the footer (05b). Signed out, the same
 * with 「サインインしていません」 (20a). Collapsed or on a medium window with the panel open: the rail.
 */
export function Sidebar() {
  const { sidebar } = useEffectiveLayout()
  const raw = useSidebar()
  const { surface } = useSurface()
  // Settings is Tiger's own page: no tab is active and no shelf row is current (11.12).
  const view =
    surface.name === 'settings'
      ? {
          ...raw,
          tabs: raw.tabs.map((r) => ({ ...r, active: false })),
          pins: raw.pins.map((r) => ({ ...r, active: false })),
          shelf: raw.shelf.map((x) => ({ ...x, current: false })),
        }
      : raw
  if (sidebar === 'rail') return <Rail view={view} />
  return <FullSidebar view={view} />
}

function FullSidebar({ view }: { view: SidebarView }) {
  const t = useT()
  const { layout } = useServices()
  return (
    <div className="sidebar" data-testid="sidebar">
      <div className="sb-top">
        <span className="lights-slot" aria-hidden="true" />
        <IconButton
          icon="sidebar"
          label={t('sidebar.collapse')}
          onClick={() => layout.toggleSidebar()}
        />
      </div>
      {view.privateWindow ? (
        <PrivateHead />
      ) : view.space ? (
        <SpaceHead view={view} />
      ) : view.signedIn ? (
        <NoSpaceHead />
      ) : (
        <SignedOutHead />
      )}
      {!view.privateWindow && view.signedIn ? <ConnectionLine /> : null}
      {!view.privateWindow && view.space ? <Shelf view={view} /> : null}
      <Pocket view={view} />
      <Footer view={view} />
    </div>
  )
}

function SpaceHead({ view }: { view: SidebarView }) {
  const t = useT()
  const { surface, toggle } = useSurface()
  const [menuOpen, setMenuOpen] = useState(false)
  const services = useServices()
  const space = view.space
  if (!space) return null
  const home = surface.name === 'space-home'
  return (
    <div
      className={cx('space-head', home && 'is-active', menuOpen && 'is-open')}
      data-overlay-anchor="space-menu-head"
    >
      <button
        type="button"
        className="space-home"
        data-testid="space-header"
        aria-label={`${space.name}：${t('sidebar.openHome')}`}
        aria-current={home ? 'page' : undefined}
        onClick={() => toggle({ name: 'space-home', section: 'items' })}
        onKeyDown={(e) => {
          // Down on the focused header opens the Space menu (11.5).
          if (e.key !== 'ArrowDown') return
          e.preventDefault()
          setMenuOpen(true)
          void presentSpaceMenu(services).finally(() => setMenuOpen(false))
        }}
      >
        <Seal size={28} hue={space.hue} char={sealChar(space.name)} />
        <span className="space-head-text">
          <span className="space-name">{space.name}</span>
          <span className="space-sub">
            {t('spaces.memberCount', { count: space.memberCount })}
            <i className="sep">・</i>
            {t('spaces.items', { count: view.shelfCount })}
          </span>
        </span>
      </button>
      <SpaceMenuButton expanded={menuOpen} onOpen={setMenuOpen} />
    </div>
  )
}

function SpaceMenuButton({ expanded, onOpen }: { expanded: boolean; onOpen(open: boolean): void }) {
  const t = useT()
  const services = useServices()
  return (
    <button
      type="button"
      className="ibtn space-more"
      aria-label={t('spaces.switch')}
      title={t('spaces.switch')}
      aria-haspopup="menu"
      aria-expanded={expanded}
      data-overlay-anchor="space-menu"
      data-testid="space-menu-button"
      onClick={() => {
        onOpen(true)
        void presentSpaceMenu(services).finally(() => onOpen(false))
      }}
    >
      <Icon name="chevDown" size={14} />
    </button>
  )
}

function PrivateHead() {
  const t = useT()
  return (
    <div className="space-head space-head--private">
      <Seal size={28} plain={<Icon name="glasses" />} />
      <span className="space-head-text">
        <span className="space-name">{t('pageState.private')}</span>
        <span className="space-sub">
          {t('private.outside')}
          <i className="sep">・</i>
          {t('private.noHistory')}
        </span>
      </span>
    </div>
  )
}

function SignedOutHead() {
  const t = useT()
  return (
    <div className="space-head space-head--private">
      <Seal size={28} plain={<Icon name="person" />} />
      <span className="space-head-text">
        <span className="space-name">{t('sidebar.signedOut')}</span>
        <span className="space-sub">{t('sidebar.noSpaces')}</span>
      </span>
    </div>
  )
}

/** Signed in, before the first Space exists (first run) or after leaving the last one. */
function NoSpaceHead() {
  const t = useT()
  return (
    <div className="space-head space-head--private">
      <Seal size={28} plain={<Icon name="plus" />} />
      <span className="space-head-text">
        <span className="space-name">{t('sidebar.noSpaceYet')}</span>
        <span className="space-sub">{t('sidebar.noSpaceYetSub')}</span>
      </span>
    </div>
  )
}

/**
 * The connection line under the Space header (20b, DESIGN.md 10.3 and 11.14): while the server
 * cannot be reached, what is happening and since when; 「接続しました。」 for 4 s once it is back.
 * Reconnecting is automatic: there is no retry button.
 */
function ConnectionLine() {
  const t = useT()
  const c = useServerConnection()
  if (!c.down && c.backAt === null) return null
  return (
    <div className="conn" role="status" data-testid="connection" data-state={c.state}>
      <Icon name={c.down ? 'offline' : 'check'} size={14} />
      <span className="conn-text">{t(`connection.${c.down ? c.state : 'online'}`)}</span>
      {c.down && c.since !== null ? (
        <span className="conn-note">
          {t('connection.since', { time: formatTime(new Date(c.since).toISOString()) })}
        </span>
      ) : null}
    </div>
  )
}

function Shelf({ view }: { view: SidebarView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const { go } = useSurface()
  return (
    <section className="shelf" aria-label={t('zone.shared')}>
      <header className="zone-head">
        <span className="zone-label">{t('zone.shared')}</span>
        <span className="zone-count">{view.shelfCount}</span>
        <button
          type="button"
          className="zone-link"
          onClick={() => go({ name: 'space-home', section: 'items' })}
        >
          {t('zone.seeAll')}
        </button>
      </header>
      {view.shelf.length ? (
        <ul className="items">
          {view.shelf.map(({ item, current }) => (
            <li key={item.id}>
              <button
                type="button"
                className={cx('item', current && 'is-current')}
                data-testid="shelf-item"
                data-item-id={item.id}
                aria-current={current ? 'true' : undefined}
                onClick={() => go({ name: 'item', itemId: item.id })}
              >
                <span className="item-ico">
                  <Icon name={sourceIcon(item.sourceType)} />
                </span>
                <span className="item-text">
                  <span className="item-title">{item.title}</span>
                  <Byline
                    parts={[
                      familyName(item.sharedBy.name),
                      t('byline.version', { version: item.currentVersion.number }),
                      formatWhen(item.updatedAt, now, locale),
                    ]}
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="zone-empty">{t('zone.sharedEmpty')}</p>
      )}
    </section>
  )
}

function Pocket({ view }: { view: SidebarView }) {
  const t = useT()
  const tabs = useTabs()
  const openTab = useOpenTab()
  const [scrolled, setScrolled] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const label = view.privateWindow ? t('zone.window') : t('zone.local')
  return (
    <section
      className={cx('pocket', view.privateWindow && 'pocket--private', scrolled && 'is-scrolled')}
      aria-label={label}
    >
      <header className="zone-head zone-head--pocket">
        <span className="zone-label">
          <Icon name="laptop" size={14} />
          {label}
        </span>
        <span className="zone-count">{view.tabCount}</span>
      </header>
      {view.pins.length ? (
        <ul className="pins">
          {view.pins.map((r) => (
            <li key={r.tab.id}>
              <button
                type="button"
                className={cx('pin', r.active && 'is-active')}
                title={tabTitle(r.tab, t)}
                aria-label={tabTitle(r.tab, t)}
                aria-current={r.active ? 'page' : undefined}
                onClick={() => openTab(r.tab.id)}
              >
                <Favicon src={r.tab.faviconUrl} />
                {r.mark?.kind === 'fresh' ? <i className="pin-pip" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div
        className="pocket-scroll"
        ref={scroller}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
      >
        <ul className="tabs" aria-label={label}>
          {view.tabs.map((r) => (
            <PocketTab key={r.tab.id} row={r} />
          ))}
        </ul>
      </div>
      <button type="button" className="tab tab--new" onClick={() => void tabs.create()}>
        <span className="tab-ico">
          <Icon name="plus" />
        </span>
        <span className="tab-title">{t('tab.new')}</span>
        <Keys keys={['cmd', 'T']} />
      </button>
    </section>
  )
}

function PocketTab({ row }: { row: SidebarTab }) {
  const t = useT()
  const tabs = useTabs()
  const openTab = useOpenTab()
  const tab = row.tab
  const title = tabTitle(tab, t)
  const glyph = tab.loadError
    ? 'warn'
    : tab.url === ''
      ? 'page'
      : /\/search\?/.test(tab.url)
        ? 'search'
        : 'globe'
  return (
    <li className="tab-li" data-testid="tab-row" data-tab-id={tab.id}>
      <button
        type="button"
        className={cx('tab', row.active && 'is-active')}
        aria-current={row.active ? 'page' : undefined}
        onClick={() => openTab(tab.id)}
        onAuxClick={(e) => {
          if (e.button === 1) tabs.close(tab.id)
        }}
      >
        <span className="tab-ico">
          <Favicon src={tab.loadError ? null : tab.faviconUrl} glyph={glyph} />
        </span>
        <span className="tab-title">{tab.loadError ? hostOf(tab.url) : title}</span>
        <TabMarks row={row} />
      </button>
      <button
        type="button"
        className="tab-close"
        aria-label={`${t('tab.close')}：${title}`}
        title={t('tab.close')}
        onClick={() => tabs.close(tab.id)}
      >
        <Icon name="close" size={14} />
      </button>
    </li>
  )
}

function Footer({ view }: { view: SidebarView }) {
  const t = useT()
  const services = useServices()
  const { surface, toggle } = useSurface()
  if (view.privateWindow)
    return (
      <footer className="sb-foot">
        <span className="private-foot">
          <Icon name="glasses" size={14} />
          {t('private.foot')}
        </span>
      </footer>
    )
  if (!view.signedIn)
    return (
      <footer className="sb-foot">
        <span className="private-foot">
          <Icon name="laptop" size={14} />
          {t('sidebar.tabsLocal')}
        </span>
      </footer>
    )
  const settings = surface.name === 'settings'
  return (
    <footer className="sb-foot">
      <div className="doors">
        {view.spaces.map((s) => {
          const current = s.id === view.space?.id
          return (
            <button
              key={s.id}
              type="button"
              className={cx('door', current && 'is-current')}
              aria-label={t('spaces.switchTo', { space: s.name })}
              title={s.name}
              aria-current={current ? 'true' : undefined}
              onClick={() => void services.client.spaces.select(s.id)}
            >
              <Seal size={24} hue={s.hue} char={sealChar(s.name)} />
            </button>
          )
        })}
        <IconButton
          icon="plus"
          label={t('spaceMenu.new')}
          onClick={() => void presentCreateSpace(services)}
        />
      </div>
      <button
        type="button"
        className={cx('me', settings && 'is-active')}
        data-testid="sidebar-me"
        aria-label={t('sidebar.account', { name: view.me?.name ?? '' })}
        aria-pressed={settings}
        onClick={() => toggle({ name: 'settings', section: 'general' })}
      >
        <Avatar name={view.me?.name ?? ''} avatarUrl={view.me?.avatarUrl} size={24} me decorative />
      </button>
    </footer>
  )
}
