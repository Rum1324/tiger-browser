import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { LinkButton } from '../components/Button'
import { Popover, PopoverFact, PopoverFoot } from '../components/Popover'
import { useOverlayT } from './text'

/**
 * Why a page can never be shared (DESIGN.md 2.3 rule 12, 05): the reason as a sentence, what it means,
 * the rule that matched, and the way to the protected list. A chrome popover under the state.
 */
export function BlockedReasonPopover() {
  const t = useOverlayT()
  const api = useOverlaySurface('blocked-reason')
  const { reason, rule } = api.props
  const what = reason ? t(`blocked.${reason}`) : t('pageState.blocked')
  return (
    <Popover title={t('blocked.sentence', { reason: what })} labelledBy="blocked-reason-title">
      <p>{t('blocked.explain')}</p>
      {rule ? <PopoverFact label={t('blocked.rule')} value={rule} /> : null}
      <PopoverFoot>
        <LinkButton data-autofocus onClick={() => api.resolve('show-list')}>
          {t('settings.builtinLink')}
        </LinkButton>
      </PopoverFoot>
    </Popover>
  )
}
