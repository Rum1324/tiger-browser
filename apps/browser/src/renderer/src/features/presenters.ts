import { errorKey, googleFlowKey, parseInviteToken } from '@tiger/client'
import type { GoogleConnection, ModelRef, SpaceHue } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import { type Notice, type Translate, translator } from '../i18n'
import { popoverAt, stageModal } from '../overlay/anchors'
import type { GoogleConnectProps, InviteSheetProps, MenuItemSpec } from '../overlay/surfaces'
import { bindAttachReconfirm } from './attach'
import { bindFirstRun } from './first-run'
import { firstFreeHue } from './hues'
import { canRemember } from './permissions'

export { firstFreeHue, SPACE_HUES } from './hues'

/**
 * The surfaces that open from a control or from an engine event rather than from a flow of
 * @tiger/client: menus (the Space menu, the export menu, the menu behind 「共有中」), the model
 * menu, the create-Space dialog, the site permission prompt and the invite offer. Each one opens
 * the overlay with plain props, waits for its answer and carries it out in the main view. A
 * designed component marks its trigger with `data-overlay-anchor="<name>"`; the popover is placed
 * next to it.
 */

const tOf = (s: AppServices): Translate =>
  translator(s.engine.settings.getState().value?.locale ?? s.client.ui.getState().locale)

/** Open a menu next to an anchor; resolves with the chosen item id, or null. */
export async function presentMenu(
  s: AppServices,
  items: MenuItemSpec[],
  anchor: string,
  side: 'below' | 'above' = 'below',
  opts: {
    className?: string
    label?: string
    width?: number
    foot?: string
    align?: 'start' | 'end'
  } = {},
): Promise<string | null> {
  const height = Math.min(
    480,
    16 +
      items.reduce((h, i) => h + (i.detail ? 44 : 32), 0) +
      items.filter((i) => i.separatorBefore).length * 9 +
      (opts.foot ? 64 : 0),
  )
  const placement = popoverAt(
    anchor,
    'menu',
    side,
    opts.align ?? 'end',
    anchor === 'space-menu' ? 4 : 6,
  )
  if (placement.mode === 'popover')
    placement.size = { width: opts.width ?? placement.size.width, height }
  const { width: _w, align: _a, ...props } = opts
  const outcome = await s.overlay.open('menu', { items, ...props }, placement).outcome
  return outcome.status === 'result' ? outcome.value : null
}

// ── The Space menu (16a) and the create dialog (16a2) ───────────────────────

export type SpaceMenuChoice =
  | { kind: 'space'; spaceId: string }
  | { kind: 'home' }
  | { kind: 'members' }
  | { kind: 'edit' }
  | { kind: 'create' }
  | { kind: 'join' }
  | { kind: 'private-window' }

/** The seal until the contract carries Space.seal: the first character of the name (DESIGN.md 14). */
const sealChar = (name: string): string => [...name.trim()][0] ?? ''

/**
 * The Space menu (DESIGN.md 11.5): the Spaces with seal, size and role (the current one checked),
 * then Space home, members, rename (owners only), new Space, join with a link, private window. Pure
 * over the store.
 */
export function spaceMenuItems(s: AppServices, t: Translate): MenuItemSpec[] {
  const { list, currentSpaceId } = s.client.spaces.store.getState()
  const current = list.find((x) => x.id === currentSpaceId)
  const items: MenuItemSpec[] = list.map((sp, i) => ({
    id: `space:${sp.id}`,
    label: sp.name,
    detail: [
      t('spaces.memberCount', { count: sp.memberCount }),
      t('spaces.items', { count: sp.itemCount }),
      t(sp.myRole === 'owner' ? 'members.owner' : 'members.member'),
    ].join('・'),
    checked: sp.id === currentSpaceId,
    seal: { hue: sp.hue, char: sealChar(sp.name) },
    section: i === 0 ? t('spaces.title') : undefined,
    testId: 'space-menu-space',
  }))
  if (current) {
    items.push(
      {
        id: 'home',
        icon: 'keep',
        label: t('command.spaceHome'),
        keys: ['shift', 'cmd', 'H'],
        separatorBefore: list.length > 0,
      },
      { id: 'members', icon: 'people', label: t('spaceMenu.members') },
    )
    if (current.myRole === 'owner')
      items.push({ id: 'edit', icon: 'sliders', label: t('spaceMenu.edit') })
  }
  items.push(
    {
      id: 'create',
      icon: 'plus',
      label: t('spaceMenu.new'),
      separatorBefore: items.length > 0,
      testId: 'space-menu-create',
    },
    { id: 'join', icon: 'link', label: t('spaceMenu.join'), testId: 'space-menu-join' },
    {
      id: 'private-window',
      icon: 'glasses',
      label: t('window.newPrivate'),
      keys: ['shift', 'cmd', 'N'],
      separatorBefore: true,
    },
  )
  return items
}

const MENU_CHOICES = ['home', 'members', 'edit', 'create', 'join', 'private-window'] as const

export function parseSpaceMenuChoice(id: string): SpaceMenuChoice | null {
  if (id.startsWith('space:')) return { kind: 'space', spaceId: id.slice('space:'.length) }
  return (MENU_CHOICES as readonly string[]).includes(id)
    ? { kind: id as (typeof MENU_CHOICES)[number] }
    : null
}

/** The Space menu's height: 28 for the heading, 44 per Space (scrolling past 7), 32 per action. */
function spaceMenuHeight(items: readonly MenuItemSpec[]): number {
  const spaces = items.filter((i) => i.seal).length
  const actions = items.length - spaces
  const rules = items.filter((i) => i.separatorBefore).length
  return 8 + (spaces ? 28 : 0) + Math.min(spaces, 7) * 44 + actions * 32 + rules * 9
}

/** The Space menu under the Space header's chevron; carries out the choice. */
export async function presentSpaceMenu(s: AppServices): Promise<SpaceMenuChoice | null> {
  const t = tOf(s)
  const items = spaceMenuItems(s, t)
  const placement = popoverAt('space-menu-head', 'menu', 'below', 'start', 4)
  if (placement.mode === 'popover') placement.size = { width: 300, height: spaceMenuHeight(items) }
  const outcome = await s.overlay.open(
    'menu',
    { items, className: 'menu--space', label: t('spaces.title') },
    placement,
  ).outcome
  const id = outcome.status === 'result' ? outcome.value : null
  const choice = id ? parseSpaceMenuChoice(id) : null
  if (!choice) return null
  switch (choice.kind) {
    case 'space':
      await s.client.spaces.select(choice.spaceId)
      break
    case 'home':
      s.router.go({ name: 'space-home', section: 'items' })
      break
    case 'members':
      s.router.go({ name: 'space-home', section: 'members' })
      break
    case 'edit':
      await presentEditSpace(s)
      break
    case 'create':
      await presentCreateSpace(s)
      break
    case 'join':
      await presentJoinInvite(s)
      break
    case 'private-window':
      await s.bridge.invoke('window.create', { private: true }).catch(() => {})
      break
  }
  return choice
}

function mutationNotice(s: AppServices): { busy: boolean; error: Notice | null } {
  const m = s.client.spaces.store.getState().mutation
  return {
    busy: m.status === 'loading',
    error: m.status === 'error' && m.error ? { key: errorKey(m.error) } : null,
  }
}

/**
 * The create-Space dialog (16a2); resolves with the new Space's id, or null when cancelled. On
 * success the window switches to the new Space.
 */
export async function presentCreateSpace(s: AppServices): Promise<string | null> {
  let created: string | null = null
  const used = s.client.spaces.store.getState().list.map((x) => x.hue)
  const base = { mode: 'create' as const, name: '', hue: firstFreeHue(used) }
  const handle = s.overlay.open(
    'create-space',
    { ...base, busy: false, error: null },
    stageModal(),
    {
      async onEvent(e) {
        if (e.type === 'cancel') return handle.close('closed')
        handle.update({ ...base, name: e.name, hue: e.hue, busy: true, error: null })
        const space = await s.client.spaces.create(e.name, e.hue)
        if (space) {
          created = space.id
          await s.client.spaces.select(space.id)
          handle.close('closed')
        } else handle.update({ ...base, name: e.name, hue: e.hue, ...mutationNotice(s) })
      },
    },
  )
  await handle.outcome
  return created
}

/** 「名前・印・色を変える…」: the same dialog filled with the current Space (owners only). */
export async function presentEditSpace(s: AppServices): Promise<boolean> {
  const space = s.client.spaces.current()
  if (!space || space.myRole !== 'owner') return false
  let saved = false
  const base = { mode: 'edit' as const, name: space.name, hue: space.hue }
  const handle = s.overlay.open(
    'create-space',
    { ...base, busy: false, error: null },
    stageModal(),
    {
      async onEvent(e) {
        if (e.type === 'cancel') return handle.close('closed')
        handle.update({ ...base, name: e.name, hue: e.hue, busy: true, error: null })
        const patch: { name?: string; hue?: SpaceHue } = {}
        if (e.name !== space.name) patch.name = e.name
        if (e.hue !== space.hue) patch.hue = e.hue
        const done = Object.keys(patch).length ? await s.client.spaces.update(space.id, patch) : space
        if (done) {
          saved = true
          handle.close('closed')
        } else handle.update({ ...base, name: e.name, hue: e.hue, ...mutationNotice(s) })
      },
    },
  )
  await handle.outcome
  return saved
}

/**
 * 「招待リンクで参加…」: one field. A link the client can read becomes the pending invite, whose
 * preview opens the accept dialog (15.3 item 18: nothing is joined before the preview is seen).
 */
export async function presentJoinInvite(s: AppServices): Promise<boolean> {
  let taken = false
  const placement = stageModal()
  const handle = s.overlay.open(
    'join-invite',
    { error: null },
    placement,
    {
      onEvent(e) {
        if (e.type === 'cancel') return handle.close('closed')
        if (!parseInviteToken(e.link)) {
          handle.update({ error: { key: 'invite.unreadable' } })
          return
        }
        taken = true
        handle.close('closed')
        void s.client.spaces.previewInvite(e.link)
      },
    },
  )
  await handle.outcome
  return taken
}

// ── The model menu (12) ──────────────────────────────────────────────────────

/** The model menu's rectangle: upward from the model button, left edges aligned, sized to its rows. */
function modelMenuPlacement(models: readonly { provider: string }[]) {
  const companies = new Set(models.map((m) => m.provider)).size
  const placement = popoverAt('model', 'model-picker', 'above', 'start')
  if (placement.mode === 'popover')
    placement.size = { width: 360, height: 4 + companies * 36 + models.length * 30 + 48 }
  return placement
}

/** The model menu above the composer's model button; the choice applies to the next question. */
export async function presentModelPicker(s: AppServices): Promise<ModelRef | null> {
  const m = s.client.models.store.getState()
  const outcome = await s.overlay.open(
    'model-picker',
    { models: m.models, selected: m.selected, defaultRef: m.memberDefault ?? m.serverDefault },
    modelMenuPlacement(m.models),
  ).outcome
  if (outcome.status !== 'result') return null
  if (outcome.value === 'default' || outcome.value === 'server') {
    s.router.go({ name: 'settings', section: 'models' })
    return null
  }
  s.client.models.select(outcome.value)
  return outcome.value
}

/**
 * Settings' 既定のモデル (19): the model menu under the picker with one more first row, 「サーバーの
 * 既定に戻す」. Choosing sets the member's default (null for the server's).
 */
export async function presentDefaultModel(s: AppServices, anchor = 'default-model'): Promise<void> {
  const m = s.client.models.store.getState()
  const companies = new Set(m.models.map((x) => x.provider)).size
  const placement = popoverAt(anchor, 'model-picker', 'below', 'start')
  if (placement.mode === 'popover')
    placement.size = { width: 360, height: 8 + 36 + companies * 36 + m.models.length * 30 }
  const outcome = await s.overlay.open(
    'model-picker',
    {
      models: m.models,
      selected: m.memberDefault ?? m.serverDefault,
      defaultRef: m.serverDefault,
      forDefault: true,
    },
    placement,
  ).outcome
  if (outcome.status !== 'result' || outcome.value === 'default') return
  await s.client.models.setDefault(outcome.value === 'server' ? null : outcome.value)
}

// ── Export menu (18a) and the menu behind 「共有中」 ──────────────────────────

export type ExportTarget = 'google' | 'copy' | 'file'

/**
 * The export menu's items (18a, DESIGN.md 11.11): Google Docs with where it goes or what it needs
 * (disabled when the server has no Google client), the clipboard, a file. Pure.
 */
export function exportMenuItems(t: Translate, google: GoogleConnection | null): MenuItemSpec[] {
  const configured = google?.configured ?? false
  return [
    {
      id: 'google',
      icon: 'doc',
      label: t('export.googleDoc'),
      detail: !configured
        ? t('export.google.not-configured')
        : google?.connected && google.email
          ? t('export.googleSub', { email: google.email })
          : t('export.googleNeeds'),
      disabled: !configured,
      leaves: true,
    },
    { id: 'copy', icon: 'copy', label: t('export.copy'), detail: t('export.copySub') },
    { id: 'file', icon: 'download', label: t('export.saveFile'), detail: t('export.saveSub') },
  ]
}

/** 「書き出す ▾」 under an answer: 6 px under the action row, aligned with its left edge. */
export async function presentExportMenu(
  s: AppServices,
  anchor = 'export',
): Promise<ExportTarget | null> {
  const t = tOf(s)
  const id = await presentMenu(
    s,
    exportMenuItems(t, s.client.google.store.getState().connection),
    anchor,
    'below',
    {
      className: 'menu--export',
      label: t('export.title'),
      width: 320,
      foot: t('export.foot'),
      align: 'start',
    },
  )
  return id === 'google' || id === 'copy' || id === 'file' ? id : null
}

/**
 * Connect Google Drive before exporting (18b): the popover says what Tiger can and cannot do, then
 * waits while the consent runs in the system browser. Resolves true once connected (the popover
 * closes and the caller exports at once), false when the member cancels.
 */
export async function presentGoogleConnect(s: AppServices, anchor = 'export'): Promise<boolean> {
  const g = s.client.google
  const props = (): GoogleConnectProps => {
    const st = g.store.getState()
    return {
      phase: st.phase === 'connecting' ? 'waiting' : 'ask',
      error: st.phase !== 'connecting' && st.error ? { key: googleFlowKey(st.error) } : null,
    }
  }
  let connected = false
  const placement = popoverAt(anchor, 'popover', 'below', 'start')
  if (placement.mode === 'popover') placement.size = { width: 336, height: 300 }
  const handle = s.overlay.open('google-connect', { phase: 'ask', error: null }, placement, {
    async onEvent(e) {
      if (e.type === 'cancel') return handle.close('closed')
      if (e.type === 'stop') return void g.cancel()
      handle.update({ phase: 'waiting', error: null })
      connected = await g.connect()
      if (connected) handle.close('closed')
      else handle.update(props())
    },
  })
  const off = g.store.subscribe(() => {
    if (!connected) handle.update(props())
  })
  await handle.outcome
  off()
  if (!connected && g.store.getState().phase === 'connecting') void g.cancel()
  return connected
}

export type SharedPageChoice = 'open-item' | 'share-version' | 'unshare' | 'ledger' | 'check'

/**
 * The items of the menu behind 「共有中」 (DESIGN.md 10.5, 15.2 item 9): 共有した内容を見る, 台帳で見る,
 * 更新を確認 with when it was last checked, then 共有を解除… for the sharer or an owner only. When
 * the page is stale it starts with 新しい版を共有…. Pure.
 */
export function sharedPageMenuItems(
  t: Translate,
  opts: { stale: boolean; canUnshare: boolean; checkedMinutesAgo: number | null },
): MenuItemSpec[] {
  const checked =
    opts.checkedMinutesAgo === null
      ? t('sharedMenu.neverChecked')
      : opts.checkedMinutesAgo < 1
        ? t('sharedMenu.checkedNow')
        : t('sharedMenu.checked', { minutes: opts.checkedMinutesAgo })
  const items: MenuItemSpec[] = []
  if (opts.stale)
    items.push({ id: 'share-version', icon: 'cross', label: t('pageState.shareNewVersion') })
  items.push(
    { id: 'open-item', icon: 'reader', label: t('sharedMenu.view') },
    { id: 'ledger', icon: 'keep', label: t('sharedMenu.ledger') },
    { id: 'check', icon: 'retry', label: t('sharedMenu.check'), detail: checked },
  )
  if (opts.canUnshare)
    items.push({
      id: 'unshare',
      icon: 'uncross',
      label: t('sharedMenu.unshare'),
      separatorBefore: true,
    })
  return items
}

/** The menu behind 「共有中」 in the capsule, under the state button, right edges aligned. */
export async function presentSharedPageMenu(
  s: AppServices,
  opts: { stale: boolean; canUnshare: boolean; checkedMinutesAgo: number | null },
): Promise<SharedPageChoice | null> {
  const t = tOf(s)
  const id = await presentMenu(s, sharedPageMenuItems(t, opts), 'page-state', 'below', {
    width: 260,
    label: t('pageState.label'),
  })
  return id === 'open-item' ||
    id === 'share-version' ||
    id === 'unshare' ||
    id === 'ledger' ||
    id === 'check'
    ? id
    : null
}

// ── Engine-driven prompts: site permissions (15a) and invite links (16c) ────

/**
 * Show the active tab's permission request as a popover under the address field as soon as it
 * arrives. Dismissing it (Escape, a click elsewhere) leaves the request waiting: the capsule and
 * the tab row keep a mark, and `reopenPermission` shows it again. Returns the cleanup.
 */
export function bindPermissionPrompts(s: AppServices): () => void {
  let showing: string | null = null
  const dismissedIds = new Set<string>()
  const check = () => {
    const active = s.engine.tabs.getState().value?.activeTabId ?? null
    const req = s.permissions.store.getState().queue.find((q) => q.tabId === active) ?? null
    if (!req || showing === req.requestId || dismissedIds.has(req.requestId)) return
    if (s.overlay.store.getState().open) return
    showing = req.requestId
    void s.overlay
      .open(
        'permission',
        { request: req, canRemember: canRemember(req) },
        popoverAt('address', 'permission', 'below', 'start'),
      )
      .outcome.then((o) => {
        showing = null
        if (o.status === 'result')
          void s.permissions.respond(req.requestId, o.value.allow, o.value.remember)
        else dismissedIds.add(req.requestId)
      })
  }
  const offs = [s.permissions.store.subscribe(check), s.engine.tabs.subscribe(check)]
  reopeners.set(s, (requestId) => {
    dismissedIds.delete(requestId)
    check()
  })
  return () => {
    for (const off of offs) off()
    reopeners.delete(s)
  }
}

const reopeners = new WeakMap<AppServices, (requestId: string) => void>()

/** Show a waiting permission request again (the mark in the capsule or on the tab row). */
export function reopenPermission(s: AppServices, requestId: string): void {
  reopeners.get(s)?.(requestId)
}

/**
 * The accept dialog's props from the pending invite (16c): the preview, the account that will join,
 * and the refusal of the preview or of the accept. Pure over the stores.
 */
export function inviteProps(s: AppServices, acceptTried: boolean): InviteSheetProps {
  const st = s.client.spaces.store.getState()
  const pending = st.pendingInvite
  const previewError = pending?.previewLoad.status === 'error' ? pending.previewLoad.error : null
  const acceptError =
    acceptTried && st.mutation.status === 'error' ? st.mutation.error : null
  const err = previewError ?? acceptError
  return {
    token: pending?.token ?? '',
    preview: pending?.preview ?? null,
    previewLoading: pending?.previewLoad.status === 'loading',
    email: s.client.session.store.getState().user?.email ?? null,
    busy: acceptTried && st.mutation.status === 'loading',
    error: err ? { key: errorKey(err) } : null,
    canSignOut: err?.code === 'invite_email_mismatch',
  }
}

/**
 * Offer an invite link the member opened (engine `invite.open`, a pasted link) as the accept dialog
 * with the invite's preview (15.3 item 18). Signed out, the member is taken to sign-in first
 * (「サインインすると、招待を開きます。」) and the dialog opens once the session exists. Accepting switches
 * the window to the Space and says so in the notice. Returns the cleanup.
 */
export function bindInviteOffer(s: AppServices): () => void {
  let open: string | null = null
  let sentToSignIn: string | null = null
  const check = () => {
    const pending = s.client.spaces.store.getState().pendingInvite
    if (!pending || open === pending.token) return
    const session = s.client.session.store.getState().status
    if (session !== 'signedIn') {
      if (session !== 'booting' && sentToSignIn !== pending.token) {
        sentToSignIn = pending.token
        s.router.go({ name: 'sign-in' })
      }
      return
    }
    // Back from sign-in: the preview refused without a session is asked for again.
    if (sentToSignIn === pending.token && pending.previewLoad.status === 'error') {
      sentToSignIn = null
      void s.client.spaces.previewInvite(pending.token)
      return
    }
    open = pending.token
    let acceptTried = false
    const handle = s.overlay.open('invite', inviteProps(s, false), stageModal(), {
      async onEvent(e) {
        if (e.type === 'dismiss') {
          s.client.spaces.dismissPendingInvite()
          return handle.close('closed')
        }
        if (e.type === 'sign-out') {
          s.client.spaces.dismissPendingInvite()
          handle.close('closed')
          await s.client.session.logout()
          return
        }
        acceptTried = true
        handle.update({ ...inviteProps(s, true), busy: true })
        const space = await s.client.spaces.acceptPendingInvite()
        if (space) {
          handle.close('closed')
          s.notices.show({ key: 'invite.joined', vars: { space: space.name } })
        } else handle.update(inviteProps(s, true))
      },
    })
    const off = s.client.spaces.store.subscribe(() => {
      if (s.client.spaces.store.getState().pendingInvite?.token === open)
        handle.update(inviteProps(s, acceptTried))
    })
    void handle.outcome.then((o) => {
      off()
      open = null
      // Escape or a click outside: the offer is put aside, not accepted.
      if (o.status === 'dismissed' && o.reason !== 'closed') s.client.spaces.dismissPendingInvite()
    })
  }
  const offs = [s.client.spaces.store.subscribe(check), s.client.session.store.subscribe(check)]
  check()
  return () => {
    for (const off of offs) off()
  }
}

/** Bind the engine-driven prompts for the life of the services. */
export function bindAutoSurfaces(s: AppServices): () => void {
  const offs = [
    bindPermissionPrompts(s),
    bindInviteOffer(s),
    bindFirstRun(s),
    bindAttachReconfirm(s.client, s.overlay),
  ]
  return () => {
    for (const off of offs) off()
  }
}

/** The presenters bound to the current services, for components. */
export function usePresenters() {
  const s = useServices()
  return useMemo(
    () => ({
      menu: (items: MenuItemSpec[], anchor: string, side?: 'below' | 'above') =>
        presentMenu(s, items, anchor, side),
      spaceMenu: () => presentSpaceMenu(s),
      createSpace: () => presentCreateSpace(s),
      modelPicker: () => presentModelPicker(s),
      exportMenu: (anchor?: string) => presentExportMenu(s, anchor),
      googleConnect: (anchor?: string) => presentGoogleConnect(s, anchor),
      sharedPageMenu: (opts: {
        stale: boolean
        canUnshare: boolean
        checkedMinutesAgo: number | null
      }) => presentSharedPageMenu(s, opts),
      reopenPermission: (requestId: string) => reopenPermission(s, requestId),
    }),
    [s],
  )
}
