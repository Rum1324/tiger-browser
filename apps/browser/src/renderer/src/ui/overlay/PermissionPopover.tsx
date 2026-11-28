import type { SitePermission } from '@tiger/shared'
import { useState } from 'react'
import { hostOf } from '../../lib/format'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Button } from '../components/Button'
import { Check } from '../components/Field'
import { PopoverFact } from '../components/Popover'
import type { IconName } from '../icons/Icon'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

/** The glyph of each site permission (DESIGN.md 13, site permissions). */
export function permissionIcon(p: SitePermission): IconName {
  switch (p) {
    case 'microphone':
      return 'mic'
    case 'camera':
    case 'camera-and-microphone':
      return 'camera'
    case 'notifications':
      return 'bell'
    case 'geolocation':
      return 'location'
    case 'clipboard-read':
      return 'clipboard'
    case 'screen-capture':
      return 'screen'
  }
}

/**
 * A site asks for a permission (DESIGN.md 10.5 `.pop--perm`, 11.1; shot 15a): under the capsule, left
 * edges aligned. Who asks and for what, what allowing means (nothing goes to Tiger or the Space),
 * the exact origin, then 「次回からも同じにする」 and the two answers. Focus starts on 「許可しない」;
 * Esc closes without answering (the request waits, marked in the capsule and on the tab row).
 */
export function PermissionPopover() {
  const t = useOverlayT()
  const api = useOverlaySurface('permission')
  const { request, canRemember } = api.props
  const [remember, setRemember] = useState(false)
  const host = hostOf(request.origin)
  const p = request.permission
  return (
    <section className="pop pop--perm" aria-label={t('permission.dialog')}>
      <header className="pop-id">
        <span className="who-glyph who-glyph--28">
          <Icon name={permissionIcon(p)} />
        </span>
        <h3>
          <b className="pop-origin">{host}</b>
          <span>{t(`permission.request.${p}`)}</span>
        </h3>
      </header>
      <p>{t(`permission.note.${p}`)}</p>
      <PopoverFact label={t('permission.site')} value={request.origin} />
      <div className="pop-foot pop-foot--split">
        {canRemember ? (
          <Check checked={remember} onChange={setRemember}>
            {t('permission.remember')}
          </Check>
        ) : (
          <span />
        )}
        <div className="foot-btns">
          <Button
            size="sm"
            data-autofocus
            data-testid="permission-deny"
            onClick={() => api.resolve({ allow: false, remember: canRemember && remember })}
          >
            {t('permission.deny')}
          </Button>
          <Button
            size="sm"
            variant="ink"
            data-testid="permission-allow"
            onClick={() => api.resolve({ allow: true, remember: canRemember && remember })}
          >
            {t('permission.allow')}
          </Button>
        </div>
      </div>
    </section>
  )
}
