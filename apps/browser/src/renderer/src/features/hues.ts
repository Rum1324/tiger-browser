import type { SpaceHue } from '@tiger/shared'

/** The colours a Space may take, in the picker's order. 墨 is the private window's (15.4 item 21). */
export const SPACE_HUES: readonly SpaceHue[] = [
  'amber',
  'coral',
  'rose',
  'violet',
  'indigo',
  'sky',
  'teal',
  'green',
]

/** The first colour none of the member's Spaces uses (16a2 preselects it). Pure. */
export function firstFreeHue(used: readonly SpaceHue[]): SpaceHue {
  return SPACE_HUES.find((h) => !used.includes(h)) ?? 'amber'
}
