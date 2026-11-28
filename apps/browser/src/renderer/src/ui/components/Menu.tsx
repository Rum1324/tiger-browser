import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef } from 'react'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'
import { Keys } from './Keys'

export interface MenuProps {
  /** The menu's accessible name. */
  label: string
  /** `menu--space` (300), `menu--export` (320), `menu--models` (360)… */
  className?: string
  /** Focus the first item on open (a menu opened from the keyboard; DESIGN.md 10.5). */
  focusFirst?: boolean
  /** Tab closes a menu and moves on (DESIGN.md 12). */
  onTab?(): void
  children: ReactNode
}

const ITEMS =
  '[role="menuitem"]:not(:disabled), [role="menuitemradio"]:not(:disabled), [role="menuitemcheckbox"]:not(:disabled)'

/**
 * `.menu` (DESIGN.md 10.5): Up and Down move (wrapping), Home and End jump, typing a character jumps
 * to the next item that starts with it, Return or Space chooses (native button), Esc is the overlay's.
 */
export function Menu({ label, className, focusFirst, onTab, children }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const items = useCallback(
    () => [...(ref.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])],
    [],
  )
  useEffect(() => {
    if (focusFirst) items()[0]?.focus()
  }, [focusFirst, items])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = items()
    if (!list.length) return
    const i = list.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => {
      e.preventDefault()
      list[(n + list.length) % list.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i < 0 ? list.length - 1 : i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(list.length - 1)
    else if (e.key === 'Tab') onTab?.()
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== ' ') {
      const ch = e.key.toLocaleLowerCase()
      for (let k = 1; k <= list.length; k++) {
        const el = list[(i + k) % list.length]
        const text = (el?.dataset.typeahead ?? el?.textContent ?? '').trim().toLocaleLowerCase()
        if (text.startsWith(ch)) return go((i + k) % list.length)
      }
    }
  }
  return (
    <div
      ref={ref}
      className={cx('menu', className)}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  )
}

export interface MenuItemProps {
  icon?: IconName
  /** Something other than a glyph in the icon column (a 28 px seal). */
  lead?: ReactNode
  label: ReactNode
  /** A second line (two-line item, 44 high). */
  detail?: ReactNode
  keys?: readonly string[]
  /** Drawn current: a check at the end, the name in 600. */
  checked?: boolean
  /** The item leaves Tiger (another company, the system browser): a trailing 「leaves Tiger」 glyph. */
  leaves?: boolean
  disabled?: boolean
  /** Text for type-ahead, when the label is not plain text. */
  typeahead?: string
  testId?: string
  onSelect(): void
}

export function MenuItem({
  icon,
  lead,
  label,
  detail,
  keys,
  checked,
  leaves,
  disabled,
  typeahead,
  testId,
  onSelect,
}: MenuItemProps) {
  const two = detail !== undefined
  return (
    <button
      type="button"
      {...(checked === undefined
        ? { role: 'menuitem' }
        : { role: 'menuitemradio', 'aria-checked': checked })}
      tabIndex={-1}
      disabled={disabled}
      data-typeahead={typeahead}
      data-testid={testId}
      className={cx('menu-item', two && 'menu-item--2', checked && 'is-on')}
      onClick={onSelect}
    >
      <span className="menu-ico">{lead ?? (icon ? <Icon name={icon} /> : null)}</span>
      <span className="menu-text">
        {two ? <span className="menu-name">{label}</span> : <span>{label}</span>}
        {two ? <span className="byline">{detail}</span> : null}
      </span>
      {keys ? <Keys keys={keys} /> : null}
      {checked ? <Icon name="check" size={14} className="menu-check" /> : null}
      {leaves ? <Icon name="exportOut" size={14} className="menu-out" /> : null}
    </button>
  )
}

export function MenuSection({ children }: { children: ReactNode }) {
  return <div className="menu-sec">{children}</div>
}

export function MenuRule() {
  return <hr className="menu-rule" />
}

export function MenuFoot({ children }: { children: ReactNode }) {
  return <div className="menu-foot">{children}</div>
}
