import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Button } from '../components/Button'
import { Popover, PopoverFacts, PopoverFoot } from '../components/Popover'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

/**
 * Connect Google Drive before an export (18b, DESIGN.md 11.11): what Tiger can and cannot do with
 * Drive and where the connection is kept; then, while the consent runs in the system browser, a
 * still dot and 「待つのをやめる」. A failure returns to the first state with its sentence.
 */
export function GoogleConnectPopover() {
  const t = useOverlayT()
  const api = useOverlaySurface('google-connect')
  const { phase, error } = api.props
  if (phase === 'waiting')
    return (
      <Popover className="pop--google" title={t('google.waitTitle')} labelledBy="google-title">
        <p>{t('google.waitBody')}</p>
        <p className="pop-wait" role="status">
          <i />
          {t('google.waiting')}
        </p>
        <PopoverFoot split>
          <span className="grow" />
          <div className="foot-btns">
            <Button size="sm" data-autofocus onClick={() => api.emit({ type: 'stop' })}>
              {t('google.stopWaiting')}
            </Button>
          </div>
        </PopoverFoot>
      </Popover>
    )
  return (
    <Popover className="pop--google" title={t('google.connectTitle')} labelledBy="google-title">
      <p>{t('google.connectBody')}</p>
      <PopoverFacts
        rows={[
          { label: t('google.can'), value: t('google.can.value') },
          { label: t('google.cannot'), value: t('google.cannot.value') },
          { label: t('google.stored'), value: t('google.stored.value') },
        ]}
      />
      {error ? (
        <p className="pop-error" role="alert">
          <Icon name="warn" size={14} />
          {t(error.key, error.vars)}
        </p>
      ) : null}
      <PopoverFoot split>
        <span className="grow" />
        <div className="foot-btns">
          <Button size="sm" onClick={() => api.emit({ type: 'cancel' })}>
            {t('common.cancel')}
          </Button>
          <Button
            size="sm"
            variant="ink"
            icon="exportOut"
            data-autofocus
            onClick={() => api.emit({ type: 'connect' })}
          >
            {t('google.connectGo')}
          </Button>
        </div>
      </PopoverFoot>
    </Popover>
  )
}
