import { useEffect } from 'react'
import { useLocale, useServices, useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import { useNow } from '../../app/useNow'
import { useIsPrivateWindow } from '../../engine/hooks'
import { useNewTab } from '../../features/new-tab'
import { useSignIn } from '../../features/session'
import { useSpaces } from '../../features/spaces'
import { useTabs } from '../../features/tabs'
import { formatTime, formatWhen, hostOf } from '../../lib/format'
import { LinkButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { Favicon } from '../components/Favicon'
import { Keys } from '../components/Keys'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { sourceIcon } from '../source'
import { PrivateNewTab } from './PrivateNewTab'

/**
 * The new tab (DESIGN.md 10.12, 11.18): the Space's recent shares at the left, this Mac's recent pages
 * at the right, a legend of key caps. The address field has focus. A private window shows 05b instead.
 */
export function NewTab() {
  const privateWindow = useIsPrivateWindow()
  if (privateWindow) return <PrivateNewTab />
  return <SpaceNewTab />
}

function SpaceNewTab() {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const view = useNewTab()
  const { current: space } = useSpaces()
  const { status } = useSignIn()
  const { go, surface } = useSurface()
  const tabs = useTabs()
  const { shortcuts } = useServices()
  const openHistory = () => shortcuts.dispatch('open-history')
  const { focusAddress } = view
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus once per new tab shown
  useEffect(() => {
    focusAddress()
  }, [surface.name === 'new-tab' ? surface.tabId : null, focusAddress])
  const tabId = surface.name === 'new-tab' ? surface.tabId : null
  return (
    <div className="newtab" data-testid="surface-new-tab">
      <section className="nt-col" aria-label={t('newTab.spaceRecentLabel')}>
        {status === 'signedIn' && space ? (
          <>
            <header className="nt-head">
              <Seal size={20} hue={space.hue} char={sealChar(space.name)} />
              <h2>{t('newTab.spaceRecent', { space: space.name })}</h2>
              <LinkButton onClick={() => go({ name: 'space-home', section: 'items' })}>
                {t('newTab.openLedger')}
              </LinkButton>
            </header>
            {view.recent.length ? (
              <ul className="nt-list">
                {view.recent.map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      className="nt-row"
                      onClick={(e) =>
                        e.metaKey && tabId
                          ? tabs.navigate(tabId, it.url)
                          : go({ name: 'item', itemId: it.id })
                      }
                    >
                      <span className="nt-ico">
                        <Icon name={sourceIcon(it.sourceType)} />
                      </span>
                      <span className="nt-text">
                        <span className="nt-title">{it.title}</span>
                        <Byline
                          parts={[
                            it.sharedBy.name,
                            t('byline.version', { version: it.currentVersion.number }),
                            formatWhen(it.updatedAt, now, locale),
                          ]}
                        />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nt-note">{t('zone.sharedEmpty')}</p>
            )}
          </>
        ) : (
          <>
            <header className="nt-head">
              <span className="nt-glyph">
                <Icon name="person" />
              </span>
              <h2>{t('sidebar.signedOut')}</h2>
              <LinkButton onClick={() => go({ name: 'sign-in' })}>{t('command.signIn')}</LinkButton>
            </header>
            <p className="nt-note">{t('signIn.skipNote')}</p>
          </>
        )}
      </section>
      <section className="nt-col" aria-label={t('newTab.localRecent')}>
        <header className="nt-head">
          <span className="nt-glyph">
            <Icon name="laptop" />
          </span>
          <h2>{t('newTab.localRecent')}</h2>
          <LinkButton onClick={openHistory}>{t('command.history')}</LinkButton>
        </header>
        {view.history?.length ? (
          <ul className="nt-list">
            {view.history.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className="nt-row"
                  onClick={() => (tabId ? tabs.navigate(tabId, h.url) : void tabs.create(h.url))}
                >
                  <span className="nt-ico">
                    <Favicon
                      src={view.faviconFor(h.url)}
                      glyph={h.url.includes('/search?') ? 'search' : 'globe'}
                    />
                  </span>
                  <span className="nt-text">
                    <span className="nt-title">{h.title || h.url}</span>
                    <Byline
                      parts={[
                        <span key="h" className="mono">
                          {hostOf(h.url)}
                        </span>,
                        formatTime(h.visitedAt),
                      ]}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : view.history ? (
          <p className="nt-note">{t('newTab.noHistory')}</p>
        ) : null}
        <p className="nt-note">{t('newTab.localNote')}</p>
      </section>
      <p className="nt-keys">
        <span>
          <Keys keys={['cmd', 'L']} />
          {t('newTab.key.address')}
        </span>
        <span>
          <Keys keys={['cmd', 'K']} />
          {t('palette.label')}
        </span>
        <span>
          <Keys keys={['cmd', '\\']} />
          {t('ask.open')}
        </span>
        <span>
          <Keys keys={['shift', 'cmd', 'S']} />
          {t('newTab.key.share')}
        </span>
      </p>
    </div>
  )
}
