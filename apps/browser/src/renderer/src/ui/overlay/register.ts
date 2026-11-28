import { registerOverlaySurface } from '../../overlay/registry'
import { BlockedReasonPopover } from './BlockedReason'
import { ConfirmDialog } from './ConfirmDialog'
import { MenuSurface } from './MenuSurface'

/**
 * The designed overlay surfaces. Imported once by each entry that draws the overlay (main.tsx for the
 * overlay view, the rig); a surface not registered here falls back to the foundation's placeholder.
 */
registerOverlaySurface('blocked-reason', BlockedReasonPopover)
registerOverlaySurface('menu', MenuSurface)
registerOverlaySurface('confirm', ConfirmDialog)
