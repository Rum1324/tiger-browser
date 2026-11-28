import type { SpaceHue } from '@tiger/shared'
import type { ReactNode } from 'react'
import { cx } from '../cx'

export type SealSize = 16 | 20 | 24 | 28 | 40

export interface SealProps {
  size?: SealSize
  /** The Space's hue: the seal carries its own `data-space`, so a seal of another Space keeps its colour. */
  hue?: SpaceHue | 'none'
  /** One character (Space.seal, today the first character of the name: DESIGN.md 14). */
  char?: string
  /** The Space holds an older version of what this seal sits on. */
  hollow?: boolean
  /** 虎: the AI, in ink. */
  ai?: boolean
  /** A neutral seal holding a glyph (private window, signed out). */
  plain?: ReactNode
  /** Accessible name; without one the seal is decorative (its words are said next to it). */
  label?: string
  className?: string
}

/** The first character of a name, the seal until the contract carries Space.seal. */
export function sealChar(name: string): string {
  return [...name.trim()][0] ?? ''
}

/**
 * A Space named in one Mincho character on its colour (DESIGN.md 5.7). Below 20 px it shows only the
 * colour in a rounded square (15.4 item 20).
 */
export function Seal({ size = 24, hue, char, hollow, ai, plain, label, className }: SealProps) {
  const text = ai ? '虎' : size < 20 ? null : (char ?? null)
  return (
    <span
      className={cx(
        'seal',
        `seal--${size}`,
        hollow && 'seal--hollow',
        ai && 'seal--ai',
        plain !== undefined && 'seal--plain',
        className,
      )}
      data-space={ai || plain !== undefined ? undefined : hue}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {plain ?? text}
    </span>
  )
}
