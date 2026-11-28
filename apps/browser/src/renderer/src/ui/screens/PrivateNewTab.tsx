import { useEffect } from 'react'
import { useServices, useT } from '../../app/context'
import { Icon, type IconName } from '../icons/Icon'

/** The private window's new tab (DESIGN.md 5.6, 05b): a title, one sentence, three statements. */
export function PrivateNewTab() {
  const t = useT()
  const { omnibox } = useServices()
  useEffect(() => omnibox.requestFocus(), [omnibox])
  const points: [IconName, 'cannot' | 'kept' | 'visible'][] = [
    ['lock', 'cannot'],
    ['keep', 'kept'],
    ['info', 'visible'],
  ]
  return (
    <div className="ntp" data-testid="surface-new-tab">
      <h1>{t('window.private')}</h1>
      <p className="ntp-lede">{t('privateTab.lede')}</p>
      <ul className="ntp-list">
        {points.map(([icon, key]) => (
          <li key={key}>
            <Icon name={icon} />
            <div>
              <b>{t(`privateTab.${key}`)}</b>
              <p>{t(`privateTab.${key}.detail`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
