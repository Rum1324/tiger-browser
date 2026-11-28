import { useEffect, useRef, useState } from 'react'
import { useServices, useT } from '../../app/context'
import { useDownloads } from '../../features/downloads'
import { useFindInPage } from '../../features/find'
import { useStore } from '../../lib/store'
import { popoverAt } from '../../overlay/anchors'
import { IconButton } from '../components/Button'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'

/**
 * The toolbar's action slot (DESIGN.md 10.4): the find field while find is open, and the downloads
 * button while there are downloads. Both sit left of the ask button; neither moves the page.
 */
export function ToolbarActions() {
  return (
    <>
      <FindField />
      <DownloadsButton />
    </>
  )
}

/**
 * `.find` (10.4, 11.3; shot 15c): 320 × 34 between the capsule and the ask button. Every change of
 * text starts a new search; Return next, ⇧Return previous, Esc closes and gives the page its focus
 * back. No match: 「見つかりません」 in ink, both arrows off (no red).
 */
export function FindField() {
  const t = useT()
  const find = useFindInPage()
  const { bridge } = useServices()
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (find.open && find.focusRequest > 0) {
      input.current?.focus()
      input.current?.select()
    }
  }, [find.open, find.focusRequest])
  if (!find.open) return null
  const none = !!find.text && find.matches === 0
  const close = () => {
    const tabId = find.tabId
    find.close()
    // Focus returns to the page (11.3).
    if (tabId) void bridge.invoke('tabs.activate', { tabId }).catch(() => {})
  }
  return (
    <search className={cx('find', focused && 'is-focus')} aria-label={t('find.placeholder')}>
      <Icon name="search" />
      <input
        ref={input}
        className="find-input"
        data-testid="find-input"
        aria-label={t('find.placeholder')}
        placeholder={t('find.placeholder')}
        value={find.text}
        spellCheck={false}
        autoComplete="off"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => find.setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (e.shiftKey) find.previous()
            else find.next()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            close()
          }
        }}
      />
      <span className={cx('find-count', none && 'is-none')} aria-live="polite">
        {none
          ? t('find.none')
          : find.text && find.matches > 0
            ? t('find.count', { active: find.activeMatch, total: find.matches })
            : ''}
      </span>
      <span className="find-rule" />
      <IconButton
        icon="chevUp"
        label={t('find.previous')}
        paper
        disabled={!find.matches}
        onClick={find.previous}
      />
      <IconButton
        icon="chevDown"
        label={t('find.next')}
        paper
        disabled={!find.matches}
        onClick={find.next}
      />
      <IconButton icon="close" label={t('find.close')} paper onClick={close} />
    </search>
  )
}

/**
 * `.dl-btn` (10.4; shot 15b): shown while there are downloads, or while their list is open. While one
 * runs, the glyph rises 2 px over a 16 px meter. Opens the list popover under it (⇧⌘J as well).
 */
export function DownloadsButton() {
  const t = useT()
  const services = useServices()
  const dl = useDownloads()
  const open = useStore(services.overlay.store, (s) => s.open?.surface === 'downloads')
  if (!dl.list.length && !open) return null
  const running = dl.active.length > 0
  const pct = dl.progress === null ? null : Math.round(dl.progress * 100)
  const label =
    running && pct !== null ? t('downloads.button', { percent: pct }) : t('downloads.title')
  return (
    <button
      type="button"
      className={cx('ibtn', 'dl-btn', open && 'is-open', running && 'is-running')}
      data-overlay-anchor="downloads"
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => {
        if (open) services.overlay.closeAll('closed')
        else if (!services.overlay.justDismissed('downloads'))
          void services.overlay.open('downloads', {}, popoverAt('downloads', 'downloads')).outcome
      }}
    >
      <Icon name="download" />
      {running ? (
        <span className="dl-meter">
          <i style={{ width: `${pct ?? 0}%` }} />
        </span>
      ) : null}
    </button>
  )
}
