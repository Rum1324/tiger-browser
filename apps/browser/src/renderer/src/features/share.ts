import {
  PROVIDER_COMPANY,
  type ShareFlowState,
  type ShareLocation,
  shareFailureKey,
  type TigerClient,
} from '@tiger/client'
import type { ExtractedPage, Item, ModelInfo, Space } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { Notice } from '../i18n'
import { useStore } from '../lib/store'
import { stageModal } from '../overlay/anchors'
import type { OverlayHost } from '../overlay/host'
import { type SpaceRef, spaceRef } from './page-share'

/**
 * Share with preview, as plain data (it is also the share sheet's props in the overlay view).
 * Nothing leaves the machine before `confirm()`: the preview is exactly what is sent.
 */
export type ShareView =
  | { phase: 'idle' }
  | { phase: 'extracting'; space: SpaceRef | null }
  | {
      phase: 'preview'
      space: SpaceRef | null
      page: ExtractedPage
      existing: ShareLocation | null
      /** Null when not shared there yet; false = same content as the shared version. */
      changed: boolean | null
    }
  | { phase: 'sending'; space: SpaceRef | null; page: ExtractedPage }
  | { phase: 'done'; space: SpaceRef | null; outcome: 'new' | 'version' | 'unchanged'; item: Item }
  | { phase: 'error'; space: SpaceRef | null; error: Notice }

export function shareView(s: ShareFlowState, spaces: readonly Space[]): ShareView {
  const ref = (id: string | null) => {
    const sp = id ? spaces.find((x) => x.id === id) : undefined
    return sp ? spaceRef(sp) : null
  }
  switch (s.phase) {
    case 'idle':
      return { phase: 'idle' }
    case 'extracting':
      return { phase: 'extracting', space: ref(s.spaceId) }
    case 'preview':
      return {
        phase: 'preview',
        space: ref(s.spaceId),
        page: s.page,
        existing: s.existing,
        changed: s.changed,
      }
    case 'sending':
      return { phase: 'sending', space: ref(s.spaceId), page: s.page }
    case 'done':
      return { phase: 'done', space: ref(s.spaceId), outcome: s.outcome, item: s.item }
    case 'error':
      return { phase: 'error', space: ref(s.spaceId), error: { key: shareFailureKey(s.failure) } }
  }
}

/** A person who will be able to read what is shared (DESIGN.md 2.6, 「読める人と送り先」). */
export interface SheetReader {
  id: string
  name: string
  avatarUrl: string | null
  role: 'owner' | 'member'
  me: boolean
}

/**
 * Who can read a share and where it goes, for the sheet's right column: the members of the target
 * Space (null when only their count is known), and the companies that receive the text when a member
 * asks (providers with a key on this server, `ModelInfo.available`).
 */
export interface ShareAudience {
  spaces: SpaceRef[]
  readers: SheetReader[] | null
  companies: string[]
}

/** The text of the version the Space holds, for the changed-line marks of an update (03b). */
export interface PreviousVersion {
  itemId: string
  version: number
  markdown: string
}

export type ShareSheetProps = ShareView & {
  audience: ShareAudience
  previous: PreviousVersion | null
}

/** The receiving companies of the models this server has a key for, in catalogue order. Pure. */
export function receivingCompanies(models: readonly ModelInfo[]): string[] {
  const out: string[] = []
  for (const m of models) {
    const c = m.available ? PROVIDER_COMPANY[m.provider] : null
    if (c && !out.includes(c)) out.push(c)
  }
  return out
}

export function shareAudience(client: TigerClient, spaceId: string | null): ShareAudience {
  const sp = client.spaces.store.getState()
  const me = client.session.store.getState().user
  const detail = sp.detail && sp.detail.spaceId === spaceId ? sp.detail : null
  const readers = detail
    ? [...detail.members]
        .sort((a, b) => (a.user.id === me?.id ? -1 : b.user.id === me?.id ? 1 : 0))
        .map((m) => ({
          id: m.user.id,
          name: m.user.name,
          avatarUrl: m.user.avatarUrl,
          role: m.role,
          me: m.user.id === me?.id,
        }))
    : null
  return {
    spaces: sp.list.map(spaceRef),
    readers,
    companies: receivingCompanies(client.models.store.getState().models),
  }
}

/** What the share sheet sends back while it stays open. */
export type ShareSheetEvent =
  | { type: 'confirm' }
  | { type: 'cancel' }
  /** Read the page again after a capture failure (15: 「もう一度読み取る」). */
  | { type: 'retry' }
  /** Share to another Space: the page is read again for it. */
  | { type: 'space'; spaceId: string }

export interface ShareActions {
  /** Extract the tab locally and show the preview (sends nothing). Defaults: active tab, current Space. */
  begin(tabId?: string | null, spaceId?: string | null): Promise<void>
  /** The only call that sends the page. */
  confirm(): Promise<boolean>
  cancel(): void
  /** Begin and present the share sheet; resolves when the sheet closes, true if it was shared. */
  present(tabId?: string | null, spaceId?: string | null): Promise<boolean>
}

export function useShare(): ShareView & ShareActions {
  const services = useServices()
  const { client } = services
  const flow = useStore(client.share.store, (s) => s)
  const spaces = useStore(client.spaces.store, (s) => s.list)
  return useMemo(() => {
    const actions = shareActions(
      services.client,
      services.overlay,
      () => services.engine.tabs.getState().value?.activeTabId ?? null,
    )
    return { ...shareView(flow, spaces), ...actions }
  }, [flow, spaces, services])
}

export function shareActions(
  client: TigerClient,
  overlay: OverlayHost,
  activeTabId: () => string | null,
): ShareActions {
  const begin = async (tabId?: string | null, spaceId?: string | null) => {
    const id = tabId ?? activeTabId()
    if (!id) return
    await client.share.begin(id, spaceId ?? client.spaces.store.getState().currentSpaceId)
  }
  return {
    begin,
    confirm: () => client.share.confirm(),
    cancel: () => client.share.cancel(),
    async present(tabId, spaceId) {
      const id = tabId ?? activeTabId()
      let target = spaceId ?? client.spaces.store.getState().currentSpaceId
      let previous: PreviousVersion | null = null
      const props = (): ShareSheetProps => ({
        ...shareView(client.share.store.getState(), client.spaces.store.getState().list),
        audience: shareAudience(client, target),
        previous,
      })
      // The readers are the members of the target Space; the version text is fetched only to mark
      // the changed lines of an update. Both are reads of what the Space already holds.
      const loadContext = () => {
        const sp = client.spaces.store.getState()
        if (target && target === sp.currentSpaceId && sp.detail?.spaceId !== target)
          void client.spaces.loadDetail(target)
        const flow = client.share.store.getState()
        const existing = flow.phase === 'preview' ? flow.existing : null
        if (
          existing &&
          flow.phase === 'preview' &&
          flow.changed &&
          previous?.itemId !== existing.itemId
        ) {
          const itemId = existing.itemId
          previous = { itemId, version: existing.versionNumber, markdown: '' }
          client.items.detail(itemId).then(
            (d) => {
              if (previous?.itemId !== itemId) return
              previous = { itemId, version: d.currentVersion.number, markdown: d.markdown }
              handle.update(props())
            },
            () => {},
          )
        }
      }
      const started = begin(id, target)
      const handle = overlay.open('share', props(), stageModal(), {
        onEvent(e) {
          if (e.type === 'confirm') void client.share.confirm()
          else if (e.type === 'cancel') handle.close('closed')
          else if (e.type === 'retry') void begin(id, target)
          else if (e.type === 'space') {
            target = e.spaceId
            previous = null
            void begin(id, target)
          }
        },
      })
      const offs = [
        client.share.store.subscribe(() => {
          loadContext()
          const v = props()
          handle.update(v)
          // A share that finished closes the sheet; the toolbar takes over (just shared + undo).
          if (v.phase === 'done') handle.close('closed')
        }),
        client.spaces.store.subscribe(() => handle.update(props())),
      ]
      loadContext()
      await started
      const outcome = await handle.outcome
      for (const off of offs) off()
      const end = client.share.store.getState()
      if (end.phase !== 'done' && end.phase !== 'sending') client.share.cancel()
      return end.phase === 'done' || outcome.status === 'result'
    },
  }
}
