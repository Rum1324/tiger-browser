import type { ComponentType, ReactNode } from 'react'
import type { SurfaceName } from '../app/router'
import { PanelShell } from '../ui/panel/PanelShell'
import { ItemDetail } from '../ui/screens/ItemDetail'
import { NewTab } from '../ui/screens/NewTab'
import { PageMessage } from '../ui/screens/PageMessage'
import { Settings } from '../ui/screens/Settings'
import { FirstRun, SignIn } from '../ui/screens/Setup'
import { SpaceHome } from '../ui/screens/SpaceHome'
import { Sidebar } from '../ui/sidebar/Sidebar'
import { PageCard } from '../ui/stage/PageCard'
import { Toolbar } from '../ui/toolbar/Toolbar'
import { ToolbarActions } from '../ui/toolbar/ToolbarActions'

/**
 * What draws each region and surface of the main view. The designed components replace the
 * placeholders here; the shell (app/Shell.tsx) does not change. Overlay surfaces register in
 * ui/overlay/register.ts instead.
 */
export const regionContent: {
  sidebar: ComponentType
  toolbar: ComponentType
  askPanel: ComponentType
  /** The card in the stage that holds the page slot or a surface, with the ring and frame. */
  stageCard: ComponentType<{ children: ReactNode }>
} = {
  sidebar: Sidebar,
  toolbar: () => <Toolbar actions={<ToolbarActions />} />,
  askPanel: PanelShell,
  stageCard: PageCard,
}

/** Surfaces that replace the page card. `page` has none: the page view is placed there instead. */
export const surfaceScreens: Record<Exclude<SurfaceName, 'page'>, ComponentType> = {
  'space-home': SpaceHome,
  settings: Settings,
  item: ItemDetail,
  'new-tab': NewTab,
  'page-problem': PageMessage,
  'sign-in': SignIn,
  'first-run': FirstRun,
}
