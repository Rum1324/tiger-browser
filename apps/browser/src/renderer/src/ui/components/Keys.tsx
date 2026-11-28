import { Icon, type IconName } from '../icons/Icon'

const GLYPH_KEYS: Record<string, IconName> = {
  cmd: 'kCmd',
  shift: 'kShift',
  ctrl: 'kCtrl',
  alt: 'kOpt',
  opt: 'kOpt',
  esc: 'kEsc',
  return: 'kReturn',
  enter: 'kReturn',
  up: 'kUp',
  down: 'kDown',
}

/**
 * Key caps (DESIGN.md 5.7): `['cmd', 'T']`. Modifier names draw Tiger's own glyphs, so no key
 * depends on font coverage; anything else is set as text.
 */
export function Keys({ keys, label }: { keys: readonly string[]; label?: string }) {
  return (
    <span className="keys" {...(label ? { 'aria-label': label } : { 'aria-hidden': true })}>
      {keys.map((k, i) => {
        const glyph = GLYPH_KEYS[k.toLowerCase()]
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a key legend is static
          <kbd className="key" key={i}>
            {glyph ? <Icon name={glyph} size={12} weight={1.25} /> : k}
          </kbd>
        )
      })}
    </span>
  )
}

/** Key caps for an Electron accelerator string such as `CmdOrCtrl+Shift+S`. */
export function acceleratorKeys(accelerator: string): string[] {
  return accelerator.split('+').map((p) => {
    const k = p.toLowerCase()
    if (k === 'cmdorctrl' || k === 'commandorcontrol' || k === 'command' || k === 'cmd')
      return 'cmd'
    if (k === 'shift' || k === 'ctrl' || k === 'control' || k === 'alt' || k === 'option')
      return k === 'control' ? 'ctrl' : k === 'option' ? 'alt' : k
    return p.length === 1 ? p.toUpperCase() : p
  })
}
