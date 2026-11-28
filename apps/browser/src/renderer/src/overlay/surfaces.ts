import type {
  CaptureBlockReason,
  ModelInfo,
  ModelRef,
  PermissionRequest,
  SpaceHue,
} from '@tiger/shared'
import type { PaletteChoice } from '../app/commands'
import type { AttachSheetEvent, AttachView } from '../features/attach'
import type { PaletteProps } from '../features/palette'
import type { ShareSheetEvent, ShareSheetProps } from '../features/share'
import type { ShareThreadEvent, ShareThreadSheetProps } from '../features/share-thread'
import type { UnshareEvent, UnshareProps } from '../features/unshare'
import type { Notice } from '../i18n'

/**
 * Every surface the overlay view can show: its props (host → overlay), its result (overlay → host,
 * closes it) and its events (overlay → host while it stays open). All plain data: they cross
 * between two pages by structured clone. A designed component registers for a name in
 * `overlay/registry.tsx`; add a new surface by adding an entry here.
 */
export interface MenuItemSpec {
  id: string
  label: string
  detail?: string
  /** A shortcut action whose accelerator to show. */
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  /** Draw a rule above this item. */
  separatorBefore?: boolean
  /** The glyph in the item's 28 px column (an IconName). */
  icon?: string
  /** The item leaves Tiger (another company, the system browser): a trailing glyph. */
  leaves?: boolean
}

export interface ConfirmProps {
  title: Notice
  body: Notice
  /** What the confirmation is about, shown verbatim (an item title). */
  subject?: string
  confirm: Notice
  destructive?: boolean
}

export interface InviteSheetProps {
  token: string
  busy: boolean
  error: Notice | null
}

export interface GoogleConnectProps {
  phase: 'ask' | 'waiting'
  /** The last attempt's failure (google.flow.*), shown above the buttons. */
  error: Notice | null
}

export interface ModelPickerProps {
  models: ModelInfo[]
  selected: ModelRef | null
  defaultRef: ModelRef | null
}

export interface OverlaySurfaceMap {
  palette: { props: PaletteProps; result: PaletteChoice; event: never }
  menu: {
    props: { items: MenuItemSpec[]; className?: string; label?: string; foot?: string }
    result: string
    event: never
  }
  confirm: { props: ConfirmProps; result: true; event: never }
  share: { props: ShareSheetProps; result: never; event: ShareSheetEvent }
  attach: { props: AttachView; result: never; event: AttachSheetEvent }
  'share-thread': { props: ShareThreadSheetProps; result: never; event: ShareThreadEvent }
  permission: {
    props: { request: PermissionRequest; canRemember: boolean }
    result: { allow: boolean; remember: boolean }
    event: never
  }
  'model-picker': { props: ModelPickerProps; result: ModelRef | 'default'; event: never }
  invite: {
    props: InviteSheetProps
    result: never
    event: { type: 'accept' } | { type: 'dismiss' }
  }
  /** Create a Space (16a2): the dialog stays open while the request runs and shows its failure. */
  'create-space': {
    props: { busy: boolean; error: Notice | null }
    result: never
    event: { type: 'create'; name: string; hue?: SpaceHue } | { type: 'cancel' }
  }
  /** Why a page can never be shared, with the rule that matched (05). */
  'blocked-reason': {
    props: { reason: CaptureBlockReason | null; rule: string | null; url: string }
    /** 「保護リストを見る」: open the protected list in Settings. */
    result: 'show-list'
    event: never
  }
  /** Unshare an item (11): what disappears, what remains; stays open while the request runs. */
  unshare: { props: UnshareProps; result: never; event: UnshareEvent }
  /**
   * Connect Google Drive before an export (18b): what Tiger can and cannot do, then waiting for the
   * system browser. Stays open while the consent runs; the host closes it on success.
   */
  'google-connect': {
    props: GoogleConnectProps
    result: never
    event: { type: 'connect' } | { type: 'stop' } | { type: 'cancel' }
  }
  /** The engine-only surfaces read the engine from the overlay view's own bridge. */
  downloads: { props: Record<string, never>; result: never; event: never }
  find: { props: { tabId: string }; result: never; event: never }
}

export type OverlaySurfaceName = keyof OverlaySurfaceMap
export type SurfaceProps<N extends OverlaySurfaceName> = OverlaySurfaceMap[N]['props']
export type SurfaceResult<N extends OverlaySurfaceName> = OverlaySurfaceMap[N]['result']
export type SurfaceEvent<N extends OverlaySurfaceName> = OverlaySurfaceMap[N]['event']

export const OVERLAY_SURFACES: readonly OverlaySurfaceName[] = [
  'palette',
  'menu',
  'confirm',
  'share',
  'attach',
  'share-thread',
  'permission',
  'model-picker',
  'google-connect',
  'invite',
  'create-space',
  'blocked-reason',
  'unshare',
  'downloads',
  'find',
]
