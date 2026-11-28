import { errorKey, googleFlowKey } from '@tiger/client'
import type { GoogleConnection, ModelRef } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import { type Translate, translator } from '../i18n'
import { popoverAt } from '../overlay/anchors'
import type { GoogleConnectProps, MenuItemSpec } from '../overlay/surfaces'
import { bindAttachReconfirm } from './attach'
import { canRemember } from './permissions'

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
  | { kind: 'create' }
  | { kind: 'join' }
  | { kind: 'private-window' }

export function spaceMenuItems(s: AppServices, t: Translate): MenuItemSpec[] {
  const { list, currentSpaceId } = s.client.spaces.store.getState()
  return [
    ...list.map((sp) => ({
      id: `space:${sp.id}`,
      label: sp.name,
      detail: t(sp.myRole === 'owner' ? 'members.owner' : 'members.member'),
      checked: sp.id === currentSpaceId,
    })),
    { id: 'home', label: t('command.spaceHome'), separatorBefore: list.length > 0 },
    { id: 'create', label: t('spaces.create') },
    { id: 'join', label: t('invite.paste') },
    { id: 'private-window', label: t('window.newPrivate'), separatorBefore: true },
  ]
}

export function parseSpaceMenuChoice(id: string): SpaceMenuChoice | null {
  if (id.startsWith('space:')) return { kind: 'space', spaceId: id.slice('space:'.length) }
  if (id === 'home' || id === 'create' || id === 'join' || id === 'private-window')
    return { kind: id }
  return null
}

/** The Space menu under the Space header's chevron; carries out the choice. */
export async function presentSpaceMenu(s: AppServices): Promise<SpaceMenuChoice | null> {
  const id = await presentMenu(s, spaceMenuItems(s, tOf(s)), 'space-menu')
  const choice = id ? parseSpaceMenuChoice(id) : null
  if (!choice) return null
  switch (choice.kind) {
    case 'space':
      await s.client.spaces.select(choice.spaceId)
      break
    case 'home':
      s.router.go({ name: 'space-home', section: 'overview' })
      break
    case 'create':
      await presentCreateSpace(s)
      break
    case 'join':
      s.router.go({ name: 'settings', section: 'spaces' })
      break
    case 'private-window':
      await s.bridge.invoke('window.create', { private: true }).catch(() => {})
      break
  }
  return choice
}

/** The create-Space dialog; resolves with the new Space's id, or null when cancelled. */
export async function presentCreateSpace(s: AppServices): Promise<string | null> {
  let created: string | null = null
  const props = () => {
    const m = s.client.spaces.store.getState().mutation
    return {
      busy: m.status === 'loading',
      error: m.status === 'error' && m.error ? { key: errorKey(m.error) } : null,
    }
  }
  const handle = s.overlay.open(
    'create-space',
    { busy: false, error: null },
    { mode: 'modal' },
    {
      async onEvent(e) {
        if (e.type === 'cancel') return handle.close('closed')
        handle.update({ ...props(), busy: true })
        const space = await s.client.spaces.create(e.name, e.hue)
        if (space) {
          created = space.id
          await s.client.spaces.select(space.id)
          handle.close('closed')
        } else handle.update(props())
      },
    },
  )
  await handle.outcome
  return created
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
  if (outcome.value === 'default') {
    s.router.go({ name: 'settings', section: 'general' })
    return null
  }
  s.client.models.select(outcome.value)
  return outcome.value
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
 * Offer an invite link the member opened (engine `invite.open` → @tiger/client's pending invite)
 * as the accept dialog. Returns the cleanup.
 */
export function bindInviteOffer(s: AppServices): () => void {
  let open: string | null = null
  const props = () => {
    const st = s.client.spaces.store.getState()
    return {
      token: st.pendingInvite?.token ?? '',
      busy: st.mutation.status === 'loading',
      error:
        st.mutation.status === 'error' && st.mutation.error
          ? { key: errorKey(st.mutation.error) }
          : null,
    }
  }
  const check = () => {
    const pending = s.client.spaces.store.getState().pendingInvite
    if (!pending || open === pending.token) return
    open = pending.token
    const handle = s.overlay.open(
      'invite',
      props(),
      { mode: 'modal' },
      {
        async onEvent(e) {
          if (e.type === 'dismiss') {
            s.client.spaces.dismissPendingInvite()
            return handle.close('closed')
          }
          handle.update({ ...props(), busy: true })
          const space = await s.client.spaces.acceptPendingInvite()
          if (space) {
            handle.close('closed')
            s.router.go({ name: 'space-home', section: 'overview' })
          } else handle.update(props())
        },
      },
    )
    void handle.outcome.then((o) => {
      open = null
      // Escape or a click outside: the offer is put aside, not accepted.
      if (o.status === 'dismissed' && o.reason !== 'closed') s.client.spaces.dismissPendingInvite()
    })
  }
  const off = s.client.spaces.store.subscribe(check)
  check()
  return off
}

/** Bind the engine-driven prompts for the life of the services. */
export function bindAutoSurfaces(s: AppServices): () => void {
  const offs = [
    bindPermissionPrompts(s),
    bindInviteOffer(s),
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
