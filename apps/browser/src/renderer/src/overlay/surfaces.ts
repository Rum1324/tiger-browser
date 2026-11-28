import type {
  CaptureBlockReason,
  InvitePreview,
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
  /** A 28 px Space seal in the item's lead column instead of a glyph (the Space menu). */
  seal?: { hue: SpaceHue; char: string }
  /** Key caps after the label (`['shift', 'cmd', 'H']`). */
  keys?: string[]
  /** A section heading drawn above this item (`.menu-sec`). */
  section?: string
  /** A stable test id for the item. */
  testId?: string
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
  /** What the server says about the invite (15.3 item 18); null while it loads or when refused. */
  preview: InvitePreview | null
  previewLoading: boolean
  /** The account that will join (「{email}として参加します。」). */
  email: string | null
  busy: boolean
  /** The invite cannot be used (preview or accept refused): the error block replaces the columns. */
  error: Notice | null
  /** `invite_email_mismatch`: offer 「サインアウト」 as a second button. */
  canSignOut: boolean
}

export interface CreateSpaceProps {
  /** 16a2 creates; 「名前・印・色を変える…」 edits the current Space with the same dialog. */
  mode: 'create' | 'edit'
  name: string
  hue: SpaceHue
  busy: boolean
  error: Notice | null
}

export interface MemberRemoveProps {
  /** The member's name, or null when the member leaves on their own (first person). */
  name: string | null
  space: { name: string; hue: SpaceHue }
  itemCount: number
  /** How many of the Space's items this member shared. */
  theirItems: number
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
  /** Settings' 既定のモデル: one more first row, 「サーバーの既定に戻す」, and no footer (19). */
  forDefault?: boolean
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
  'model-picker': {
    props: ModelPickerProps
    /** 'default': 既定を変える… (opens Settings); 'server': サーバーの既定に戻す (Settings only). */
    result: ModelRef | 'default' | 'server'
    event: never
  }
  invite: {
    props: InviteSheetProps
    result: never
    event: { type: 'accept' } | { type: 'dismiss' } | { type: 'sign-out' }
  }
  /** Create a Space (16a2): the dialog stays open while the request runs and shows its failure. */
  'create-space': {
    props: CreateSpaceProps
    result: never
    event: { type: 'create'; name: string; hue: SpaceHue } | { type: 'cancel' }
  }
  /** 「招待リンクで参加…」: one field; a readable link goes on to the accept dialog (16c). */
  'join-invite': {
    props: { error: Notice | null }
    result: never
    event: { type: 'join'; link: string } | { type: 'cancel' }
  }
  /** Remove a member, or leave the Space (16b): できなくなること / 残るもの. */
  'member-remove': {
    props: MemberRemoveProps
    result: never
    event: { type: 'confirm' } | { type: 'cancel' }
  }
  /** The built-in protected list (19): categories and their host counts, read-only. */
  'protected-list': {
    props: { categories: { key: string; count: number }[] }
    result: never
    event: never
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
  'join-invite',
  'member-remove',
  'protected-list',
  'blocked-reason',
  'unshare',
  'downloads',
  'find',
]
