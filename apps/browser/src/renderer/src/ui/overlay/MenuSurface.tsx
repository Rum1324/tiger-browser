import { Fragment } from 'react'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Menu, MenuFoot, MenuItem, MenuRule, MenuSection } from '../components/Menu'
import { Seal } from '../components/Seal'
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
          {it.section ? <MenuSection>{it.section}</MenuSection> : null}
          <MenuItem
            icon={it.icon as IconName | undefined}
            lead={it.seal ? <Seal size={28} hue={it.seal.hue} char={it.seal.char} /> : undefined}
            keys={it.keys}
            testId={it.testId}
            label={it.label}
            detail={it.detail}
            checked={it.checked}
            disabled={it.disabled}
            leaves={it.leaves}
            onSelect={() => api.resolve(it.id)}
          />
        </Fragment>
      ))}
      {api.props.foot ? <MenuFoot>{api.props.foot}</MenuFoot> : null}
    </Menu>
  )
}
