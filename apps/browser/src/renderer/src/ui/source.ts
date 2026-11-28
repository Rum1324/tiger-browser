import type { SourceType } from '@tiger/shared'
import type { IconName } from './icons/icon-data'

/** The glyph of a shared item by its source type (prototype parts.js SOURCE). */
export function sourceIcon(type: SourceType): IconName {
  switch (type) {
    case 'google-doc':
      return 'doc'
    case 'google-sheet':
      return 'grid'
    case 'google-slides':
      return 'slides'
    case 'slack':
      return 'hash'
    case 'notion':
      return 'note'
    case 'pdf':
      return 'pdf'
    default:
      return 'globe'
  }
}

/** The dictionary key of a source type's label (「Google ドキュメント」). */
export const sourceLabelKey = (type: SourceType) => `source.${type}` as const
