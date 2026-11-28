import type { ReactNode } from 'react'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'

export interface NoticeProps {
  icon?: IconName
  title: ReactNode
  detail?: ReactNode
  action?: { label: ReactNode; onAct(): void }
  closeLabel: string
  onClose(): void
  /** Hold the notice while the pointer is over it or it has focus (10.2). */
  onHold?(held: boolean): void
  className?: string
}

/**
 * The one transient message (DESIGN.md 10.2), inverse ink. `role="status"`, it never takes focus.
 * The product draws it in the toolbar capsule (`notice--capsule`, 15.3 item 13).
 */
export function Notice({
  icon = 'info',
  title,
  detail,
  action,
  closeLabel,
  onClose,
  onHold,
  className,
}: NoticeProps) {
  return (
    <div
      className={cx('notice', className)}
      role="status"
      onPointerEnter={() => onHold?.(true)}
      onPointerLeave={() => onHold?.(false)}
      onFocus={() => onHold?.(true)}
      onBlur={() => onHold?.(false)}
    >
      <Icon name={icon} size={14} />
      <span className="notice-text">
        <b>{title}</b>
        {detail ? <span className="notice-detail">{detail}</span> : null}
      </span>
      {action ? (
        <button type="button" className="notice-act" onClick={action.onAct}>
          {action.label}
        </button>
      ) : null}
      <button
        type="button"
        className="ibtn notice-x"
        aria-label={closeLabel}
        title={closeLabel}
        onClick={onClose}
      >
        <Icon name="close" size={12} weight={1.25} />
      </button>
    </div>
  )
}
