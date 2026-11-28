import {
  type AttachFlowState,
  attachFailureKey,
  MAX_ATTACHMENTS,
  PROVIDER_COMPANY,
  type TigerClient,
} from '@tiger/client'
import type { ExtractedPage, ModelRef } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { Notice } from '../i18n'
import { useStore } from '../lib/store'
import { stageModal } from '../overlay/anchors'
import type { OverlayHost } from '../overlay/host'
import type { PreviousVersion } from './share'

/**
 * Attach the current page to ONE question of the private ask thread, with a preview and the name of
 * the company the page is sent to (the provider of the model that will answer). The page leaves the
 * machine only when that question is posted. Plain data: also the attach sheet's props.
 *
 * `reconfirm`: the member changed to a model of another company while pages were attached; the
 * sheet names the new company and nothing is sent until it is confirmed again (DESIGN.md 15.1 item 2).
 */
export interface AttachView {
  mode: 'attach' | 'reconfirm'
  phase: AttachFlowState['phase']
  /** The page being previewed (attach), or the first page to confirm again (reconfirm). */
  page: ExtractedPage | null
  /** Reconfirm: every attached page that waits for the new company. */
  pending: ExtractedPage[]
  error: Notice | null
  /** Who receives the page: a company name, or null for the local test model. */
  company: string | null
  /** The model that will answer, as the menu names it. */
  model: string | null
  /** The member at this Mac: the only reader. */
  me: { name: string; avatarUrl: string | null } | null
  /** The Space of this window holds this page at a version: the sheet says it stays as it is. */
  held: PreviousVersion | null
  /** Pages already attached to the next question. */
  drafts: ExtractedPage[]
  max: number
  full: boolean
}

export type AttachSheetEvent = { type: 'confirm' } | { type: 'cancel' }

export interface AttachActions {
  /** Extract the tab (default: active) and show the preview. Creates the private thread if needed. */
  begin(tabId?: string | null): Promise<void>
  confirm(): boolean
  cancel(): void
  remove(index: number): void
  /** Begin and present the attach sheet; resolves true when the page was added to the draft. */
  present(tabId?: string | null): Promise<boolean>
}

export function receivingCompany(
  selected: ModelRef | null,
  fallback: ModelRef | null,
): string | null {
  const ref = selected ?? fallback
  return ref ? PROVIDER_COMPANY[ref.provider] : null
}

const NO_DRAFTS: ExtractedPage[] = []

interface ViewExtras {
  mode?: AttachView['mode']
  held?: PreviousVersion | null
}

export function attachView(client: TigerClient, extras: ViewExtras = {}): AttachView {
  const t = client.threads.store.getState()
  const m = client.models.store.getState()
  const drafts = t.privateThreadId ? (t.drafts[t.privateThreadId] ?? NO_DRAFTS) : NO_DRAFTS
  const ref = m.selected ?? m.memberDefault ?? m.serverDefault
  const info = ref ? m.models.find((x) => x.provider === ref.provider && x.id === ref.id) : null
  const user = client.session.store.getState().user
  const mode = extras.mode ?? 'attach'
  const pending =
    mode === 'reconfirm' && t.privateThreadId ? pendingConsent(client, t.privateThreadId) : []
  const a = t.attach
  return {
    mode,
    phase: a.phase,
    page: mode === 'reconfirm' ? (pending[0] ?? null) : a.phase === 'preview' ? a.page : null,
    pending,
    error: a.phase === 'error' && mode === 'attach' ? { key: attachFailureKey(a.failure) } : null,
    company: receivingCompany(m.selected, m.memberDefault ?? m.serverDefault),
    model: info?.label ?? ref?.id ?? null,
    me: user ? { name: user.name, avatarUrl: user.avatarUrl } : null,
    held: extras.held ?? null,
    drafts,
    max: MAX_ATTACHMENTS,
    full: drafts.length >= MAX_ATTACHMENTS,
  }
}

/**
 * Attached pages whose consent was given for another company than the one that would answer now.
 * Only pages that were confirmed and then lost their consent count (a model change); with no model
 * at all there is nothing to name, so nothing is asked.
 */
export function pendingConsent(client: TigerClient, threadId: string): ExtractedPage[] {
  const s = client.threads.store.getState()
  const provider = client.models.store.getState().selected?.provider ?? null
  if (provider === null) return []
  const consent = s.draftConsent[threadId] ?? []
  return (s.drafts[threadId] ?? []).filter((_, i) => (consent[i] ?? null) !== provider)
}

/** Where the Space of this window holds a page, for the sheet's notes and the changed-line marks. */
function heldIn(client: TigerClient, url: string): PreviousVersion | null {
  const spaceId = client.spaces.store.getState().currentSpaceId
  const loc = spaceId ? client.urlShare.inSpace(url, spaceId) : null
  return loc ? { itemId: loc.itemId, version: loc.versionNumber, markdown: '' } : null
}

/** The attach flow for the active tab, as plain view data and actions (tests, the harness). */
/** The attach flow for the active tab, as plain view data and actions (tests, the harness). */
export function useAttach(): AttachView & AttachActions {
  const services = useServices()
  const { client } = services
  const threads = useStore(client.threads.store, (s) => s)
  const selected = useStore(client.models.store, (s) => s.selected)
  // biome-ignore lint/correctness/useExhaustiveDependencies: the view is read from the two stores selected above
  return useMemo(
    () => ({
      ...attachView(client),
      ...attachActions(
        client,
        services.overlay,
        () => services.engine.tabs.getState().value?.activeTabId ?? null,
      ),
    }),
    [threads, selected, client, services],
  )
}

export function attachActions(
  client: TigerClient,
  overlay: OverlayHost,
  activeTabId: () => string | null,
): AttachActions {
  const begin = async (tabId?: string | null) => {
    const id = tabId ?? activeTabId()
    if (!id) return
    const thread = await client.threads.ensurePrivateThread()
    if (!thread) return
    await client.threads.beginAttach(thread.id, id)
  }
  const removeAt = (index: number) => {
    const tid = client.threads.store.getState().privateThreadId
    if (tid) client.threads.removeAttachment(tid, index)
  }
  return {
    begin,
    confirm: () => client.threads.confirmAttach(),
    cancel: () => client.threads.cancelAttach(),
    remove: removeAt,
    async present(tabId) {
      const started = begin(tabId)
      let attached = false
      let held: PreviousVersion | null = null
      const view = () => attachView(client, { held })
      // The text the Space holds, to mark what the attached page has that it does not (09).
      const loadHeld = () => {
        const a = client.threads.store.getState().attach
        if (a.phase !== 'preview' || held) return
        held = heldIn(client, a.page.url)
        const itemId = held?.itemId
        if (!itemId) return
        client.items.detail(itemId).then(
          (d) => {
            if (held?.itemId !== itemId) return
            held = { itemId, version: d.currentVersion.number, markdown: d.markdown }
            handle.update(view())
          },
          () => {},
        )
      }
      const handle = overlay.open('attach', view(), stageModal(), {
        onEvent(e) {
          if (e.type === 'confirm') {
            attached = client.threads.confirmAttach()
            if (attached) handle.close('closed')
          }
          if (e.type === 'cancel') handle.close('closed')
        },
      })
      const offs = [
        client.threads.store.subscribe(() => {
          loadHeld()
          handle.update(view())
        }),
        client.models.store.subscribe(() => handle.update(view())),
      ]
      await started
      await handle.outcome
      for (const off of offs) off()
      if (!attached && client.threads.store.getState().attach.phase !== 'idle')
        client.threads.cancelAttach()
      return attached
    },
  }
}

/**
 * Ask again when the receiving company changes (DESIGN.md 15.1 item 2): as soon as attached pages
 * lose their consent (the member chose a model of another company), the attach sheet opens in
 * `reconfirm` mode naming the new company. Confirming binds them to it; cancelling takes them out
 * of the question, so no page ever waits silently for a company the member has not seen named.
 * Returns the cleanup.
 */
export function bindAttachReconfirm(client: TigerClient, overlay: OverlayHost): () => void {
  let open = false
  const check = () => {
    if (open) return
    const tid = client.threads.store.getState().privateThreadId
    if (!tid || !pendingConsent(client, tid).length) return
    if (overlay.store.getState().open) return
    open = true
    let confirmed = false
    const handle = overlay.open('attach', attachView(client, { mode: 'reconfirm' }), stageModal(), {
      onEvent(e) {
        if (e.type === 'confirm') {
          confirmed = client.threads.reconfirmAttachments(tid)
          if (confirmed) handle.close('closed')
        }
        if (e.type === 'cancel') handle.close('closed')
      },
    })
    const off = client.models.store.subscribe(() =>
      handle.update(attachView(client, { mode: 'reconfirm' })),
    )
    void handle.outcome.then(() => {
      off()
      if (!confirmed) {
        const provider = client.models.store.getState().selected?.provider ?? null
        const s = client.threads.store.getState()
        const consent = s.draftConsent[tid] ?? []
        // Highest index first, so the indexes of the pages still to remove do not move.
        for (let i = (s.drafts[tid] ?? []).length - 1; i >= 0; i--)
          if ((consent[i] ?? null) !== provider) client.threads.removeAttachment(tid, i)
      }
      open = false
    })
  }
  const offs = [client.threads.store.subscribe(check), overlay.store.subscribe(check)]
  return () => {
    for (const off of offs) off()
  }
}
