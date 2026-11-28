import { cx } from '../cx'

export interface AvatarProps {
  name: string
  avatarUrl?: string | null
  size?: 20 | 24 | 28
  /** The member at this Mac: an outlined disc (solid ink is the AI's alone). */
  me?: boolean
  /** The character of the monogram; defaults to the first of the name. */
  mono?: string
  className?: string
  /** Decorative when the name is written next to it. */
  decorative?: boolean
}

/** A person: the photo when the account has one, a neutral monogram otherwise (DESIGN.md 5.7). */
export function Avatar({
  name,
  avatarUrl,
  size = 24,
  me,
  mono,
  className,
  decorative,
}: AvatarProps) {
  const a11y = decorative
    ? { 'aria-hidden': true }
    : { role: 'img', 'aria-label': name, title: name }
  if (avatarUrl)
    return (
      <span className={cx('av', `av--${size}`, 'av--photo', className)} {...a11y}>
        <img src={avatarUrl} alt="" width={size} height={size} />
      </span>
    )
  return (
    <span className={cx('av', `av--${size}`, me && 'av--me', className)} {...a11y}>
      {mono ?? [...name.trim()][0] ?? ''}
    </span>
  )
}
