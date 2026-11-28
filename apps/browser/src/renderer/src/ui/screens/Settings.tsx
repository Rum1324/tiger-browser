import type { Settings as EngineSettings, SitePermission } from '@tiger/shared'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import { useRememberedPermissions } from '../../features/permissions'
import { useSettings } from '../../features/settings'
import {
  SETTINGS_SECTIONS,
  type SettingsSectionId,
  settingsSectionOf,
  useSettingsPage,
} from '../../features/settings-page'
import { Avatar } from '../components/Avatar'
import { Button, IconButton, LinkButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { Choice } from '../components/Field'
import { Input } from '../components/Field'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'

/**
 * Settings (19, DESIGN.md 11.12, 10.11 and 15.3 item 17): a surface that replaces the page card.
 * The section list at the left follows the scroll position and scrolls to a section on click; every
 * change is saved at once (no save button, no message). Remembered site permissions are listed with
 * 「取り消す」 under プライバシー.
 */
export function Settings() {
  const t = useT()
  const { surface } = useSurface()
  const initial = settingsSectionOf(surface.name === 'settings' ? surface.section : 'general')
  const [current, setCurrent] = useState<SettingsSectionId>(initial)
  const body = useRef<HTMLDivElement>(null)
  const page = useSettingsPage()
  const refs = useRef<Partial<Record<SettingsSectionId, HTMLElement | null>>>({})

  useEffect(() => {
    if (initial !== 'general') refs.current[initial]?.scrollIntoView({ block: 'start' })
  }, [initial])

  // The current section is the last one whose heading has passed the top of the body.
  useEffect(() => {
    const el = body.current
    if (!el) return
    const onScroll = () => {
      const top = el.getBoundingClientRect().top + 24
      let on: SettingsSectionId = 'general'
      for (const id of SETTINGS_SECTIONS) {
        const sec = refs.current[id]
        if (sec && sec.getBoundingClientRect().top <= top) on = id
      }
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) on = SETTINGS_SECTIONS.at(-1) ?? on
      setCurrent(on)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const go = (id: SettingsSectionId) => {
    setCurrent(id)
    refs.current[id]?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const label: Record<SettingsSectionId, string> = {
    general: t('settings.general'),
    privacy: t('settings.privacy'),
    models: t('settings.models'),
    account: t('settings.account'),
  }
  const sec = (id: SettingsSectionId, children: ReactNode) => (
    <section
      className="set-sec"
      aria-labelledby={`set-h-${id}`}
      ref={(el) => {
        refs.current[id] = el
      }}
    >
      <h2 className="set-h" id={`set-h-${id}`}>
        {label[id]}
      </h2>
      {children}
    </section>
  )
  return (
    <div className="settings" data-testid="surface-settings">
      <nav className="setnav" aria-label={t('settings.navLabel')}>
        <h1>{t('settings.title')}</h1>
        <ul>
          {SETTINGS_SECTIONS.map((id) => (
            <li key={id}>
              <button
                type="button"
                className={cx('setnav-item', current === id && 'is-on')}
                aria-current={current === id ? 'true' : undefined}
                onClick={() => go(id)}
              >
                {label[id]}
              </button>
            </li>
          ))}
        </ul>
        <p className="setnav-about">
          {page.app ? <span>{t('settings.version', { version: page.app.version })}</span> : null}
          {page.app ? (
            <span>{t('settings.chromium', { version: page.app.chromiumVersion.split('.')[0] ?? '' })}</span>
          ) : null}
          {page.server ? <span className="mono">{page.server}</span> : null}
        </p>
      </nav>
      <div className="setbody" ref={body}>
        {sec('general', <General />)}
        {sec('privacy', <Privacy onProtected={() => void page.showProtectedList()} />)}
        {sec(
          'models',
          <Row label={t('settings.defaultModel')} help={t('settings.defaultModelNote')}>
            <button
              type="button"
              className="picker picker--set"
              aria-haspopup="menu"
              data-overlay-anchor="default-model"
              data-testid="default-model"
              disabled={!page.signedIn}
              onClick={() => void page.pickDefaultModel()}
            >
              <span className="who-glyph who-glyph--28">
                <Icon name="exportOut" />
              </span>
              <span className="picker-text">
                <span className="picker-name">
                  {page.defaultModel?.model.label ?? t('settings.noModel')}
                </span>
                {page.defaultModel ? (
                  <Byline
                    parts={[
                      page.defaultModel.company ?? t('models.local'),
                      t(`models.tier.${page.defaultModel.model.tier}`),
                    ]}
                  />
                ) : null}
              </span>
              <Icon name="chevDown" size={14} />
            </button>
          </Row>,
        )}
        {sec('account', <Account />)}
      </div>
    </div>
  )
}

function Row({
  label,
  help,
  top,
  children,
}: {
  label: string
  help?: string
  top?: boolean
  children: ReactNode
}) {
  return (
    <div className={cx('set-row', top && 'set-row--top')}>
      <div className="set-label">
        <b>{label}</b>
        {help ? <p>{help}</p> : null}
      </div>
      <div className="set-ctl">{children}</div>
    </div>
  )
}

function General() {
  const t = useT()
  const s = useSettings()
  const v = s.settings
  if (!v) return null
  return (
    <>
      <Row label={t('settings.language')}>
        <Choice<EngineSettings['locale']>
          label={t('settings.language')}
          value={v.locale}
          onChange={(locale) => void s.setLocale(locale)}
          options={[
            { value: 'ja', label: t('language.ja') },
            { value: 'en', label: t('language.en') },
          ]}
        />
      </Row>
      <Row label={t('settings.theme')}>
        <Choice<EngineSettings['theme']>
          label={t('settings.theme')}
          value={v.theme}
          onChange={(theme) => void s.setTheme(theme)}
          options={[
            { value: 'system', label: t('theme.system') },
            { value: 'light', label: t('theme.light') },
            { value: 'dark', label: t('theme.dark') },
          ]}
        />
      </Row>
      <Row label={t('settings.searchEngine')} help={t('settings.searchNote')}>
        <Choice<EngineSettings['searchEngine']>
          label={t('settings.searchEngine')}
          value={v.searchEngine}
          onChange={(engine) => void s.setSearchEngine(engine)}
          options={[
            { value: 'google', label: 'Google' },
            { value: 'duckduckgo', label: 'DuckDuckGo' },
            { value: 'bing', label: 'Bing' },
          ]}
        />
      </Row>
    </>
  )
}

function Privacy({ onProtected }: { onProtected(): void }) {
  const t = useT()
  const s = useSettings()
  const [host, setHost] = useState('')
  const [invalid, setInvalid] = useState(false)
  const hosts = s.settings?.userBlockedHosts ?? []
  const add = async () => {
    if (!host.trim()) return
    const ok = await s.addBlockedHost(host)
    setInvalid(!ok)
    if (ok) setHost('')
  }
  return (
    <>
      <Row label={t('settings.blockedHosts')} help={t('settings.blockedHostsNote')} top>
        {hosts.length ? (
          <ul className="hosts" data-testid="blocked-hosts">
            {hosts.map((h) => (
              <li className="hostrow" key={h}>
                <span className="mono">{h}</span>
                <IconButton
                  paper
                  icon="close"
                  label={t('settings.blockedHostsRemoveNamed', { host: h })}
                  onClick={() => void s.removeBlockedHost(h)}
                />
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="hostadd"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <Input
            size="sm"
            mono
            value={host}
            placeholder="example.com"
            aria-label={t('settings.blockedHostsField')}
            data-testid="blocked-host-input"
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => {
              setHost(e.target.value)
              setInvalid(false)
            }}
          />
          <Button type="submit" data-testid="blocked-host-add">
            {t('settings.blockedHostsAdd')}
          </Button>
        </form>
        {invalid ? (
          <p className="field-error" role="alert">
            <Icon name="warn" size={14} />
            <span>{t('settings.hostInvalid')}</span>
          </p>
        ) : null}
      </Row>
      <Row label={t('settings.builtin')} help={t('settings.builtinNote')} top>
        <p className="set-text">{t('settings.builtinList')}</p>
        <LinkButton data-overlay-anchor="protected-list" onClick={onProtected}>
          {t('settings.builtinLink')}
        </LinkButton>
      </Row>
      <SitePermissions />
    </>
  )
}

/** Remembered site permissions with 「取り消す」 for each (15.3 item 17). */
function SitePermissions() {
  const t = useT()
  const r = useRememberedPermissions()
  return (
    <Row label={t('settings.sitePermissions')} help={t('settings.sitePermissionsNote')} top>
      {r.list.length ? (
        <ul className="hosts hosts--perms" data-testid="remembered-permissions">
          {r.list.map((p) => (
            <li className="hostrow" key={`${p.origin} ${p.permission}`}>
              <span className="perm-text">
                <span className="mono">{p.origin.replace(/^https?:\/\//, '')}</span>
                <Byline
                  parts={[
                    t(`permission.${p.permission}` as `permission.${SitePermission}`),
                    t(p.allow ? 'settings.permAllowed' : 'settings.permDenied'),
                  ]}
                />
              </span>
              <Button
                size="sm"
                data-testid="permission-revoke"
                aria-label={t('settings.permRevokeNamed', { origin: p.origin })}
                onClick={() => void r.revoke(p.origin, p.permission)}
              >
                {t('settings.permRevoke')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="set-text set-text--quiet">{t('settings.permNone')}</p>
      )}
    </Row>
  )
}

function Account() {
  const t = useT()
  const page = useSettingsPage()
  const g = page.google
  return (
    <>
      <Row label="Tiger">
        {page.user ? (
          <div className="acct">
            <Avatar name={page.user.name} avatarUrl={page.user.avatarUrl} size={28} me decorative />
            <span className="picker-text">
              <span className="picker-name">{page.user.name}</span>
              <span className="byline mono">{page.user.email}</span>
            </span>
            <Button data-testid="sign-out" onClick={() => void page.signOut()}>
              {t('signIn.signOut')}
            </Button>
          </div>
        ) : (
          <div className="acct">
            <span className="who-glyph who-glyph--28">
              <Icon name="person" />
            </span>
            <span className="picker-text">
              <span className="picker-name">{t('sidebar.signedOut')}</span>
            </span>
            <Button onClick={page.signIn}>{t('settings.signIn')}</Button>
          </div>
        )}
      </Row>
      <Row label={t('settings.googleDrive')} help={t('settings.googleNote')}>
        {!g?.configured ? (
          <p className="set-text">{t('settings.googleNotConfigured')}</p>
        ) : (
          <div className="acct">
            <span className="who-glyph who-glyph--28">
              <Icon name="doc" />
            </span>
            <span className="picker-text">
              <span className="picker-name">
                {g.connected ? t('settings.connected') : t('settings.notConnected')}
              </span>
              {g.connected && g.email ? <span className="byline mono">{g.email}</span> : null}
            </span>
            {g.connected ? (
              <Button disabled={page.googleBusy} onClick={() => void page.disconnectGoogle()}>
                {t('export.disconnectGoogle')}
              </Button>
            ) : (
              <Button
                data-overlay-anchor="google-connect"
                disabled={page.googleBusy}
                onClick={() => void page.connectGoogle()}
              >
                {t('export.connectGoogle')}
              </Button>
            )}
          </div>
        )}
      </Row>
    </>
  )
}
