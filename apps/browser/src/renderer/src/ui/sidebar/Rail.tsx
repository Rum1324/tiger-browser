import { useSyncExternalStore } from 'react'
import { useServices, useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import type { SidebarTab, SidebarView } from '../../features/sidebar'
import { useOpenTab, useTabs } from '../../features/tabs'
import { IconButton } from '../components/Button'
import { Favicon } from '../components/Favicon'
import { Seal, sealChar } from '../components/Seal'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'
import { tabTitle } from './TabRow'

const subscribeHeight = (cb: () => void) => {
  window.addEventListener('resize', cb)
  return () => window.removeEventListener('resize', cb)
}
const windowHeight = () => window.innerHeight

/** Favicon rows that fit the rail at this window height (the rest is counted as +n). */
export function railRows(height: number): number {
  return Math.max(3, Math.floor((height - 330) / 33))
}

/**
 * The collapsed sidebar (DESIGN.md 2.4, 5.1, 14b): a 52 px rail with the Space seal, the shelf count,
 * and this Mac's tabs as favicons with corner marks (solid, hollow, or a 10 px lock).
 */
export function Rail({ view }: { view: SidebarView }) {
  const t = useT()
  const { layout } = useServices()
  const { toggle, go } = useSurface()
  const tabs = useTabs()
  const openTab = useOpenTab()
  const height = useSyncExternalStore(subscribeHeight, windowHeight, () => 900)
  const all = [...view.pins, ...view.tabs]
  const max = railRows(height)
  const shown = all.slice(0, max)
  const more = all.length - shown.length
  const space = view.space
  return (
    <div className="sidebar sidebar--rail" data-testid="sidebar">
      <div className="sb-top">
        <span className="lights-slot" aria-hidden="true" />
      </div>
      {space && !view.privateWindow ? (
        <>
          <button
            type="button"
            className="rail-btn rail-space"
            aria-label={`${space.name}：${t('sidebar.openHome')}`}
            title={space.name}
            onClick={() => toggle({ name: 'space-home', section: 'items' })}
          >
            <Seal size={28} hue={space.hue} char={sealChar(space.name)} />
          </button>
          <button
            type="button"
            className="rail-btn rail-shelf"
            aria-label={t('rail.shelf', { count: view.shelfCount })}
            title={t('zone.shared')}
            onClick={() => go({ name: 'space-home', section: 'items' })}
          >
            <Icon name="keep" />
            <span className="rail-count">{view.shelfCount}</span>
          </button>
        </>
      ) : null}
      <section className="pocket pocket--rail" aria-label={t('zone.local')}>
        <span className="rail-head" title={t('zone.local')}>
          <Icon name="laptop" size={14} />
        </span>
        <ul className="rail-tabs">
          {shown.map((r) => (
            <li key={r.tab.id}>
              <button
                type="button"
                className={cx('rail-tab', r.active && 'is-active')}
                title={tabTitle(r.tab, t)}
                aria-label={tabTitle(r.tab, t)}
                aria-current={r.active ? 'page' : undefined}
                onClick={() => openTab(r.tab.id)}
              >
                <Favicon src={r.tab.faviconUrl} glyph={r.tab.loadError ? 'warn' : 'globe'} />
                <RailMark row={r} />
              </button>
            </li>
          ))}
        </ul>
        {more > 0 ? <span className="rail-more">+{more}</span> : null}
        <button
          type="button"
          className="rail-tab rail-new"
          aria-label={t('tab.new')}
          title={t('tab.new')}
          onClick={() => void tabs.create()}
        >
          <Icon name="plus" />
        </button>
      </section>
      <footer className="sb-foot sb-foot--rail">
        <IconButton
          icon="sidebar"
          label={t('sidebar.expand')}
          onClick={() => layout.toggleSidebar()}
        />
      </footer>
    </div>
  )
}

function RailMark({ row }: { row: SidebarTab }) {
  const m = row.mark
  if (!m) return null
  if (m.kind === 'blocked')
    return (
      <i className="rail-pip rail-pip--lock">
        <Icon name="lock" size={10} weight={1.25} />
      </i>
    )
  if (m.kind === 'stale') return <i className="rail-pip rail-pip--hollow" data-space={m.hue} />
  return <i className="rail-pip" data-space={m.hue} />
}
