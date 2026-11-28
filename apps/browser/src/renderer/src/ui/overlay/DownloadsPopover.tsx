import type { Download } from '@tiger/shared'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useNow } from '../../app/useNow'
import type { Translate } from '../../i18n'
import { formatTime, formatWhen, hostOf } from '../../lib/format'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { IconButton, LinkButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'
import { useOverlayBridge, useOverlayLocale, useOverlayT } from './text'

/** The glyph of a file by its extension (11.2). Pure. */
export function downloadIcon(filename: string): IconName {
  const ext = filename.toLowerCase().split('.').pop() ?? ''
  if (ext === 'pdf') return 'pdf'
  if (['csv', 'xlsx', 'xls', 'numbers', 'tsv'].includes(ext)) return 'grid'
  if (['zip', 'tar', 'gz', 'tgz', '7z', 'rar', 'bz2', 'xz'].includes(ext)) return 'folder'
  return 'doc'
}

/** Under 1 MB in KB without decimals, otherwise MB with one decimal (11.2). Pure. */
export function formatSize(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

const mb = (bytes: number) => (bytes / 1_000_000).toFixed(1)

/** The second line of a row, by state (11.2). Pure apart from the clock. */
export function downloadMeta(d: Download, t: Translate, when: (iso: string) => string): string[] {
  const host = hostOf(d.url)
  const progress =
    d.totalBytes > 0
      ? t('downloads.progress', { received: mb(d.receivedBytes), total: mb(d.totalBytes) })
      : formatSize(d.receivedBytes)
  switch (d.state) {
    case 'progressing':
      return [t('downloads.state.progressing'), progress, host]
    case 'paused':
      return [t('downloads.state.paused'), progress, host]
    case 'completed':
      return [formatSize(d.totalBytes || d.receivedBytes), when(d.startedAt), host]
    case 'interrupted':
      return [t('downloads.state.interrupted'), when(d.startedAt), host]
    case 'cancelled':
      return [t('downloads.state.cancelled'), when(d.startedAt), host]
  }
}

/**
 * The downloads list (DESIGN.md 10.5 `.pop--list`, 11.2; shot 15b): newest first, every
 * `Download.state`, the note that files stay on this Mac. Reads the engine through the overlay
 * view's own bridge; nothing here reaches the server.
 */
export function DownloadsPopover() {
  const t = useOverlayT()
  const locale = useOverlayLocale()
  const now = useNow()
  const bridge = useOverlayBridge()
  useOverlaySurface('downloads')
  const [list, setList] = useState<Download[]>([])
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!bridge) return
    let live = true
    bridge.invoke('downloads.list').then(
      (l) => live && setList(l),
      () => {},
    )
    const off = bridge.on('downloads.changed', (l) => setList(l))
    return () => {
      live = false
      off()
    }
  }, [bridge])
  const quiet = (p: Promise<unknown> | undefined) => void p?.catch(() => {})
  const today = new Date(now).toDateString()
  const when = (iso: string) =>
    new Date(iso).toDateString() === today ? formatTime(iso) : formatWhen(iso, now, locale)
  const recent = [...list].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('.dl-text') ?? [])]
    const i = rows.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const n = e.key === 'ArrowDown' ? i + 1 : i < 0 ? rows.length - 1 : i - 1
      rows[(n + rows.length) % rows.length]?.focus()
    } else if (e.key === 'Backspace' && (e.metaKey || e.ctrlKey) && i >= 0) {
      const d = recent[i]
      if (d && (d.state === 'progressing' || d.state === 'paused')) {
        e.preventDefault()
        quiet(bridge?.invoke('downloads.cancel', { id: d.id }))
      }
    }
  }

  return (
    <section className="pop pop--list" aria-labelledby="downloads-title">
      <header className="pop-head">
        <h3 id="downloads-title">{t('downloads.title')}</h3>
        {recent.length ? (
          <LinkButton onClick={() => quiet(bridge?.invoke('downloads.clear'))}>
            {t('downloads.clear')}
          </LinkButton>
        ) : null}
      </header>
      {recent.length ? (
        <ul className="dls" ref={listRef} onKeyDown={onKeyDown}>
          {recent.map((d, index) => {
            const running = d.state === 'progressing' || d.state === 'paused'
            const off = d.state === 'cancelled' || d.state === 'interrupted'
            const pct = d.totalBytes > 0 ? Math.round((d.receivedBytes / d.totalBytes) * 100) : 0
            const meta = downloadMeta(d, t, when)
            return (
              <li key={d.id} className={cx('dl', off && 'is-off')}>
                <span className="dl-ico">
                  <Icon name={downloadIcon(d.filename)} />
                </span>
                <button
                  type="button"
                  className="dl-text"
                  data-autofocus={index === 0 ? '' : undefined}
                  aria-disabled={d.state !== 'completed'}
                  onClick={() => {
                    if (d.state === 'completed')
                      quiet(bridge?.invoke('downloads.open', { id: d.id }))
                  }}
                >
                  <span className="dl-name">{d.filename}</span>
                  <Byline
                    parts={[
                      meta[0],
                      meta[1],
                      <span className="mono" key="host">
                        {meta[2]}
                      </span>,
                    ]}
                  />
                  {running ? (
                    <span
                      className="meter"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      aria-label={d.filename}
                    >
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  ) : null}
                </button>
                {running ? (
                  <IconButton
                    icon="close"
                    paper
                    label={t('downloads.cancelNamed', { name: d.filename })}
                    onClick={() => quiet(bridge?.invoke('downloads.cancel', { id: d.id }))}
                  />
                ) : d.state === 'completed' ? (
                  <IconButton
                    icon="folder"
                    paper
                    label={t('downloads.showNamed', { name: d.filename })}
                    onClick={() => quiet(bridge?.invoke('downloads.showInFolder', { id: d.id }))}
                  />
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="dls-empty">{t('downloads.empty')}</p>
      )}
      <footer className="pop-note">
        <Icon name="laptop" size={14} />
        <span>{t('downloads.note')}</span>
      </footer>
    </section>
  )
}
