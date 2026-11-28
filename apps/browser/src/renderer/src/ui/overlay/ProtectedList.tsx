import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Popover } from '../components/Popover'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

/**
 * 「保護リストを見る」 (19, DESIGN.md 11.12): the categories of pages Tiger itself never captures,
 * read-only, in a 336 px popover under the link. The per-category host counts the design names are
 * not exported by packages/shared, so each row is the category alone.
 */
export function ProtectedListPopover() {
  const t = useOverlayT()
  const api = useOverlaySurface('protected-list')
  return (
    <Popover
      title={t('settings.builtin')}
      labelledBy="protected-list-title"
      className="pop--protected"
    >
      <p>{t('settings.builtinNote')}</p>
      <ul className="protected" data-testid="protected-list">
        {api.props.categories.map((c) => (
          <li key={c}>
            <Icon name="lock" size={14} />
            <span>{t(`blocked.${c}` as 'blocked.banking')}</span>
          </li>
        ))}
      </ul>
    </Popover>
  )
}
