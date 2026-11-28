import type { ReactNode } from 'react'
import { useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import { usePageShare } from '../../features/page-share'
import { useSignIn } from '../../features/session'
import { useSpaces } from '../../features/spaces'
import { useTabs } from '../../features/tabs'
import { useAskPanel } from '../../features/threads'
import { useEffectiveLayout } from '../../layout/regions'
import { Button, IconButton } from '../components/Button'
import { Capsule } from './Capsule'

/**
 * The toolbar (DESIGN.md 4, 5.2): back, forward and reload; the capsule (where the page is, and who
 * can read it); the action slot (downloads, find: added by their own components) and the ask button.
 */
export function Toolbar({ actions }: { actions?: ReactNode }) {
  const t = useT()
  const tabs = useTabs()
  const { surface, back: routeBack } = useSurface()
  const { sidebar } = useEffectiveLayout()
  const ask = useAskPanel()
  const share = usePageShare()
  const { status } = useSignIn()
  const { current: space } = useSpaces()
  const tab = tabs.activeTab
  const onPage = surface.name === 'page' || surface.name === 'page-problem'
  const routed =
    surface.name === 'space-home' || surface.name === 'settings' || surface.name === 'item'
  const canBack = routed || (onPage && !!tab?.canGoBack)
  const canForward = onPage && !!tab?.canGoForward
  const canReload = onPage && !!tab && tab.url !== ''
  // Space home and an item are the Space's own pages: no ask button there (shots 04, 21).
  const showAsk =
    !tabs.privateWindow &&
    status === 'signedIn' &&
    !!space &&
    share.state !== 'private' &&
    surface.name !== 'item' &&
    surface.name !== 'space-home' &&
    surface.name !== 'settings' &&
    surface.name !== 'sign-in' &&
    surface.name !== 'first-run'
  return (
    <div className="toolbar" data-testid="toolbar">
      <div className="nav">
        {sidebar === 'rail' ? <span className="nav-lights" aria-hidden="true" /> : null}
        <IconButton
          icon="back"
          label={t('nav.back')}
          disabled={!canBack}
          onClick={() => (routed ? routeBack() : tab && tabs.back(tab.id))}
        />
        <IconButton
          icon="fwd"
          label={t('nav.forward')}
          disabled={!canForward}
          onClick={() => tab && tabs.forward(tab.id)}
        />
        {tab?.isLoading && onPage ? (
          <IconButton icon="close" label={t('nav.stop')} onClick={() => tabs.stop(tab.id)} />
        ) : (
          <IconButton
            icon="reload"
            label={t('nav.reload')}
            disabled={!canReload}
            onClick={() => tab && tabs.reload(tab.id)}
          />
        )}
      </div>
      <Capsule />
      <div className="actions">
        {actions}
        {showAsk ? (
          <Button
            variant="paper"
            icon="chat"
            className="ask"
            pressed={ask.open}
            data-overlay-anchor="ask"
            data-testid="ask-toggle"
            onClick={ask.toggle}
          >
            {t('ask.open')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
