import { registerOverlaySurface } from '../../overlay/registry'
import { AttachSheet } from './AttachSheet'
import { BlockedReasonPopover } from './BlockedReason'
import { ConfirmDialog } from './ConfirmDialog'
import { CreateSpaceDialog } from './CreateSpaceDialog'
import { DownloadsPopover } from './DownloadsPopover'
import { GoogleConnectPopover } from './GoogleConnect'
import { InviteDialog } from './InviteDialog'
import { JoinInviteDialog } from './JoinInviteDialog'
import { MemberRemoveDialog } from './MemberRemoveDialog'
import { MenuSurface } from './MenuSurface'
import { ModelMenu } from './ModelMenu'
import { Palette } from './Palette'
import { PermissionPopover } from './PermissionPopover'
import { ProtectedListPopover } from './ProtectedList'
import { ShareSheet } from './ShareSheet'
import { ShareThreadSheet } from './ShareThreadSheet'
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
registerOverlaySurface('palette', Palette)
registerOverlaySurface('downloads', DownloadsPopover)
registerOverlaySurface('permission', PermissionPopover)
registerOverlaySurface('model-picker', ModelMenu)
registerOverlaySurface('google-connect', GoogleConnectPopover)
registerOverlaySurface('share-thread', ShareThreadSheet)
registerOverlaySurface('create-space', CreateSpaceDialog)
registerOverlaySurface('join-invite', JoinInviteDialog)
registerOverlaySurface('invite', InviteDialog)
registerOverlaySurface('member-remove', MemberRemoveDialog)
registerOverlaySurface('protected-list', ProtectedListPopover)
