import { registerOverlaySurface } from '../../overlay/registry'
import { BlockedReasonPopover } from './BlockedReason'
import { ConfirmDialog } from './ConfirmDialog'
import { AttachSheet } from './AttachSheet'
import { MenuSurface } from './MenuSurface'
import { ShareSheet } from './ShareSheet'
import { UnshareDialog } from './UnshareDialog'

/**
 * The designed overlay surfaces. Imported once by each entry that draws the overlay (main.tsx for the
 * overlay view, the rig); a surface not registered here falls back to the foundation's placeholder.
 */
registerOverlaySurface('blocked-reason', BlockedReasonPopover)
registerOverlaySurface('menu', MenuSurface)
registerOverlaySurface('confirm', ConfirmDialog)
registerOverlaySurface('share', ShareSheet)
registerOverlaySurface('attach', AttachSheet)
registerOverlaySurface('unshare', UnshareDialog)
