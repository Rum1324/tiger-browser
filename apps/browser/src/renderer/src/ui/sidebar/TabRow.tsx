import type { Tab } from '@tiger/shared'
import { useT } from '../../app/context'
import type { SidebarTab } from '../../features/sidebar'
import type { Translate } from '../../i18n'
import { Seal, sealChar } from '../components/Seal'
import { Icon, type IconName } from '../icons/Icon'

const PERMISSION_GLYPH: Record<string, IconName> = {
  microphone: 'mic',
  camera: 'camera',
  'camera-and-microphone': 'camera',
  notifications: 'bell',
  geolocation: 'location',
  'clipboard-read': 'clipboard',
  'screen-capture': 'screen',
}

export const permissionGlyph = (p: string): IconName => PERMISSION_GLYPH[p] ?? 'info'

/** What a tab row is called: its title, or its URL, or 「新しいタブ」. */
export function tabTitle(tab: Tab, t: Translate): string {
  return tab.title || tab.url || t('tab.new')
}

/**
 * The trailing marks of a tab row, 4 px apart (DESIGN.md 5.1, 9 item 8): sound, a waiting permission,
 * the crash warning, the dashed glyph of an attachment, then the lock or the seal of its URL.
 */
export function TabMarks({ row }: { row: SidebarTab }) {
  const t = useT()
  const { tab, mark } = row
  const marks = []
  if (tab.audible)
    marks.push(
      <span key="sound" className="tab-sound" title={t('tab.audible')}>
        <Icon name="sound" size={14} label={t('tab.audible')} />
      </span>,
    )
  if (row.asks)
    marks.push(
      <span key="asks" className="tab-asks" title={t('permission.waiting')}>
        <Icon name={permissionGlyph(row.asks)} size={14} label={t('permission.waiting')} />
        <i />
      </span>,
    )
  if (tab.crashed)
    marks.push(
      <span key="crashed" className="tab-lock" title={t('tab.crashedMark')}>
        <Icon name="warn" size={14} label={t('tab.crashedMark')} />
      </span>,
    )
  if (row.attached)
    marks.push(
      <span key="frame" className="tab-frame" title={t('tab.attached')}>
        <Icon name="frame" size={16} label={t('tab.attached')} />
      </span>,
    )
  if (mark?.kind === 'blocked')
    marks.push(
      <span key="lock" className="tab-lock" title={t('pageState.blocked')}>
        <Icon name="lock" size={14} label={t('pageState.blocked')} />
      </span>,
    )
  else if (mark)
    marks.push(
      <Seal
        key="seal"
        size={16}
        hue={mark.hue}
        char={sealChar(mark.name)}
        hollow={mark.kind === 'stale'}
        label={
          mark.kind === 'stale'
            ? t('tab.markStale', { space: mark.name })
            : t('tab.markShared', { space: mark.name })
        }
      />,
    )
  return marks.length ? <span className="tab-trail">{marks}</span> : null
}
