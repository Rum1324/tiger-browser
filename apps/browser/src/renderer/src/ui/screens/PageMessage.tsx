import { useEffect, useRef } from 'react'
import { useT } from '../../app/context'
import { useEngineSettings } from '../../engine/hooks'
import { loadErrorFamily, loadErrorPoints, usePageProblem } from '../../features/page-problem'
import { useTabs } from '../../features/tabs'
import { hostOf } from '../../lib/format'
import { Button } from '../components/Button'
import { Icon, type IconName } from '../icons/Icon'

const POINT_GLYPH: Record<string, IconName> = {
  checkAddress: 'search',
  checkNetwork: 'offline',
  wait: 'clock',
}

const ENGINE_NAME = { google: 'Google', duckduckgo: 'DuckDuckGo', bing: 'Bing' } as const

/**
 * A page that is not there (DESIGN.md 10.10, 11.15, 11.16), drawn by Tiger in the page card while the
 * page view is hidden: a load error by family, or the page's process ended. Focus starts on 再読み込み.
 */
export function PageMessage() {
  const t = useT()
  const p = usePageProblem()
  const tabs = useTabs()
  const engine = useEngineSettings((s) => s?.searchEngine ?? 'google')
  const reload = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (p.tabId) reload.current?.focus({ preventScroll: true })
  }, [p.tabId])
  if (!p.problem) return null
  const host = hostOf(p.url)
  const reloadButton = (
    <Button ref={reload} icon="reload" keys={['cmd', 'R']} onClick={() => void p.retry()}>
      {t('nav.reload')}
    </Button>
  )
  if (p.problem.kind === 'crashed')
    return (
      <div className="ntp ntp--msg" data-testid="page-problem" role="alert">
        <h1>{t('crashed.title')}</h1>
        <p className="ntp-lede">{t('crashed.lede')}</p>
        <ul className="ntp-list">
          <Point icon="reload" text={t('crashed.reload')} detail={t('crashed.reload.detail')} />
          <Point icon="keep" text={t('crashed.shared')} detail={t('crashed.shared.detail')} />
        </ul>
        <div className="ntp-actions">
          {reloadButton}
          <Button icon="close" keys={['cmd', 'W']} onClick={() => p.tabId && tabs.close(p.tabId)}>
            {t('tab.close')}
          </Button>
        </div>
      </div>
    )
  const family = loadErrorFamily(p.problem.code)
  const [before, after] = t(`loadError.${family}`, { host: '\u0000' }).split('\u0000')
  const searchable = family !== 'certificate' && family !== 'offline'
  return (
    <div className="ntp ntp--msg" data-testid="page-problem" role="alert">
      <h1>{t('loadError.title')}</h1>
      <p className="ntp-lede">
        {before}
        {after !== undefined ? (
          <>
            <b>{host}</b>
            {after}
          </>
        ) : null}
      </p>
      {loadErrorPoints(family).length ? (
        <ul className="ntp-list">
          {loadErrorPoints(family).map((k) => (
            <Point
              key={k}
              icon={POINT_GLYPH[k] ?? 'info'}
              text={t(`loadError.${k}`)}
              detail={t(`loadError.${k}.detail`)}
            />
          ))}
        </ul>
      ) : null}
      <div className="ntp-actions">
        {reloadButton}
        {searchable ? (
          <Button icon="search" onClick={() => p.tabId && tabs.navigate(p.tabId, host)}>
            {t('loadError.search', { host, engine: ENGINE_NAME[engine] })}
          </Button>
        ) : null}
      </div>
      <p className="ntp-detail">
        {p.problem.description}（{p.problem.code}）
      </p>
    </div>
  )
}

function Point({ icon, text, detail }: { icon: IconName; text: string; detail: string }) {
  return (
    <li>
      <Icon name={icon} />
      <div>
        <b>{text}</b>
        <p>{detail}</p>
      </div>
    </li>
  )
}
