import {
  forwardRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
} from 'react'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'

/** `.field-label`: 12/600 +0.02em. */
export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return htmlFor ? (
    <label className="field-label" htmlFor={htmlFor}>
      {children}
    </label>
  ) : (
    <span className="field-label">{children}</span>
  )
}

/** A field error: warning glyph, 12/600 ink, never red (10.1). */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p className="field-error" id={id} role="alert">
      <Icon name="warn" size={14} />
      <span>{children}</span>
    </p>
  )
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** md 36 high, 15 px (forms) · sm 30 high, 13 px (settings, rows). */
  size?: 'md' | 'sm'
  mono?: boolean
  /** The message under the field; the line turns to 1.5 px ink. */
  error?: ReactNode
}

/**
 * `.input`: 1 px control line, 1.5 px ink when focused (focus is drawn on the box, the native input
 * inside has none). The box is a label so a click anywhere in it focuses the field.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = 'md', mono, error, className, id, ...rest },
  ref,
) {
  const auto = useId()
  const fieldId = id ?? auto
  const errId = `${fieldId}-error`
  return (
    <>
      <span
        className={cx(
          'input',
          size === 'sm' && 'input--sm',
          error ? 'is-error' : null,
          'input-box',
          className,
        )}
      >
        <input
          ref={ref}
          id={fieldId}
          className={cx('input-el', mono && 'mono')}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          {...rest}
        />
      </span>
      {error ? <FieldError id={errId}>{error}</FieldError> : null}
    </>
  )
})

export interface CheckProps {
  checked: boolean
  onChange(checked: boolean): void
  disabled?: boolean
  children?: ReactNode
}

/** `.check`: a 16 px box and its label in one 28 px target; Space toggles (10.1). A native checkbox. */
export function Check({ checked, onChange, disabled, children }: CheckProps) {
  return (
    <label className={cx('check', checked && 'is-on', disabled && 'is-disabled')}>
      <input
        type="checkbox"
        className="sr-only check-input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="check-box" aria-hidden="true">
        {checked ? <Icon name="check" size={12} /> : null}
      </span>
      {children}
    </label>
  )
}

export interface ChoiceOption<V extends string> {
  value: V
  label: ReactNode
}

export interface ChoiceProps<V extends string> {
  options: readonly ChoiceOption<V>[]
  /** null: a required choice with no default (「選んでください」 before it). */
  value: V | null
  onChange(value: V): void
  label: string
  /** The words before an undecided required choice. */
  undecidedLabel?: ReactNode
  disabled?: boolean
}

/**
 * `.seg.seg--box`: the choice (10.1). A radiogroup: Left and Right move and choose, the chosen item
 * is a fill and a check. A required choice has no default and says so.
 */
export function Choice<V extends string>({
  options,
  value,
  onChange,
  label,
  undecidedLabel,
  disabled,
}: ChoiceProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = options.findIndex((o) => o.value === value)
  const onKey = (e: KeyboardEvent, i: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0
    if (!step) return
    e.preventDefault()
    const next = (i + step + options.length) % options.length
    const opt = options[next]
    if (!opt) return
    onChange(opt.value)
    refs.current[next]?.focus()
  }
  const group = (
    <span
      className="seg seg--box"
      role="radiogroup"
      aria-label={label}
      style={value === null ? { boxShadow: 'inset 0 0 0 1px var(--line-control)' } : undefined}
    >
      {options.map((o, i) => {
        const on = o.value === value
        return (
          // biome-ignore lint/a11y/useSemanticElements: a segmented control with roving focus; native radios cannot draw the design's box
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index === -1 && i === 0) ? 0 : -1}
            disabled={disabled}
            className={cx('seg-item', on && 'is-on')}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {on ? <Icon name="check" size={12} /> : null}
            {o.label}
          </button>
        )
      })}
    </span>
  )
  if (value !== null || !undecidedLabel) return group
  return (
    <span className="choice-undecided">
      <span className="xchg-ask">
        <i />
        {undecidedLabel}
      </span>
      {group}
    </span>
  )
}
