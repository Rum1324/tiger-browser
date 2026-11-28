import { Fragment } from 'react'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Menu, MenuItem, MenuRule } from '../components/Menu'
import type { IconName } from '../icons/Icon'
import { useOverlayT } from './text'

/** The generic `menu` surface (DESIGN.md 10.5): items with optional second lines, rules and checks. */
export function MenuSurface() {
  const t = useOverlayT()
  const api = useOverlaySurface('menu')
  return (
    <Menu
      label={api.props.label ?? t('common.more')}
      className={api.props.className}
      focusFirst
      onTab={() => api.dismiss('closed')}
    >
      {api.props.items.map((it) => (
        <Fragment key={it.id}>
          {it.separatorBefore ? <MenuRule /> : null}
          <MenuItem
            icon={it.icon as IconName | undefined}
            label={it.label}
            detail={it.detail}
            checked={it.checked}
            disabled={it.disabled}
            onSelect={() => api.resolve(it.id)}
          />
        </Fragment>
      ))}
    </Menu>
  )
}
