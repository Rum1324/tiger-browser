import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from 'react'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'
import { Keys } from './Keys'

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>

export interface ButtonProps extends Native {
  /**
   * paper: on the frame, 1 px Space line (the ask button) · line: on paper, 1 px line ·
   * quiet: text only · space: the Space's solid (share confirm) · ink: inverse (send, destructive).
   */
  variant?: 'paper' | 'line' | 'quiet' | 'space' | 'ink'
  /** md 30 high · sm 28 · lg 36 (used once: sign in). */
  size?: 'md' | 'sm' | 'lg'
  icon?: IconName
  /** Glyph size; 16 for md and lg, 14 for sm. */
  iconSize?: number
  /** Key caps after the label (`['cmd', 'R']`). */
  keys?: readonly string[]
  /** A menu button: a 12 px chevron at 70% after the label (10.1). */
  menu?: boolean
  /** Toggle buttons: drawn pressed (the ask button while the panel is open). */
  pressed?: boolean
  children?: ReactNode
}

/** `.btn` (DESIGN.md 5.2, 10.1). Labels are verb stems; the caller passes translated text. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'line',
    size = 'md',
    icon,
    iconSize,
    keys,
    menu,
    pressed,
    className,
    children,
    type,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cx(
        'btn',
        `btn--${variant}`,
        size === 'sm' && 'btn--sm',
        size === 'lg' && 'btn--lg',
        pressed && 'is-pressed',
        className,
      )}
      {...(pressed !== undefined ? { 'aria-pressed': pressed } : {})}
      {...rest}
    >
      {icon ? <Icon name={icon} size={iconSize ?? (size === 'sm' ? 14 : 16)} /> : null}
      {children}
      {menu ? <Icon name="chevDown" size={12} className="btn-chev" /> : null}
      {keys ? <Keys keys={keys} /> : null}
    </button>
  )
})

export interface IconButtonProps extends Native {
  icon: IconName
  /** The accessible name (also the tooltip). */
  label: string
  iconSize?: number
  /** On paper rather than on the Space's frame. */
  paper?: boolean
}

/** `.ibtn`: 28 × 28, a 16 px glyph, radius 6 (DESIGN.md 5.2). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, iconSize = 16, paper, className, type, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cx('ibtn', paper && 'ibtn--paper', className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  )
})

/** `.link`: an underlined text button (12/600). */
export function LinkButton({ className, type, ...rest }: Native & { children?: ReactNode }) {
  return <button type={type ?? 'button'} className={cx('link', className)} {...rest} />
}

/** `.tag`: 18 high, 12/400, paper-3 (「あなた」). */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>
}

/** `.meter`: 2 px of ink on paper-4; `value` 0..1. */
export function Meter({ value, label }: { value: number; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <span
      className="meter"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <i style={{ width: `${pct}%` }} />
    </span>
  )
}
