import type { TigerClient } from '@tiger/client'
import type { Item, ItemDetail, ItemVersionRef } from '@tiger/shared'
import { useEffect, useMemo, useState } from 'react'
import { useServices } from '../app/context'
import { useStore } from '../lib/store'
import { type ShareAudience, shareAudience } from './share'
import { canUnshare, presentUnshare } from './unshare'

/**
 * A shared item as the Space holds it (DESIGN.md 11.17, shot 21): the stored Markdown, the version
 * history and who can read it. The title and byline come from the ledger row at once; the text and
 * the versions arrive after. An item unshared meanwhile becomes `gone` (the tombstone sentence).
 */
export type ItemLoad = 'loading' | 'ready' | 'gone' | 'error'

export interface ItemView {
  itemId: string
  /** The ledger's row: shown before the detail arrives. */
  item: Item | null
  detail: ItemDetail | null
  versions: ItemVersionRef[]
  load: ItemLoad
  audience: ShareAudience
  canUnshare: boolean
  /** Open the source page in a new tab of this Space. */
  openPage(): void
  unshare(): Promise<boolean>
  toLedger(): void
  retry(): void
}

/** Whether a failed read means the item no longer exists. Pure. */
export function itemGone(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === 'item_not_found' || code === 'not_found'
}

async function loadItem(client: TigerClient, itemId: string) {
  const [detail, versions] = await Promise.all([
    client.items.detail(itemId),
    client.items.versions(itemId),
  ])
  return { detail, versions: [...versions].sort((a, b) => b.number - a.number) }
}

export function useItemDetail(itemId: string): ItemView {
  const services = useServices()
  const { client, bridge, router } = services
  const listed = useStore(client.items.store, (s) => s.items.find((i) => i.id === itemId) ?? null)
  const spaces = useStore(client.spaces.store, (s) => s)
  const models = useStore(client.models.store, (s) => s.models)
  const [state, setState] = useState<{
    detail: ItemDetail | null
    versions: ItemVersionRef[]
    load: ItemLoad
  }>({ detail: null, versions: [], load: 'loading' })
  const [attempt, setAttempt] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` changes when 「もう一度」 asks to read again
  useEffect(() => {
    let live = true
    setState({ detail: null, versions: [], load: 'loading' })
    loadItem(client, itemId).then(
      (r) => live && setState({ ...r, load: 'ready' }),
      (e) => live && setState({ detail: null, versions: [], load: itemGone(e) ? 'gone' : 'error' }),
    )
    return () => {
      live = false
    }
  }, [client, itemId, attempt])

  // Unshared while open (by this member or another): the row leaves the ledger.
  const wasListed = useMemo(() => ({ seen: false }), [])
  if (listed) wasListed.seen = true
  const gone = state.load === 'gone' || (wasListed.seen && !listed && state.load === 'ready')

  useEffect(() => {
    const sp = client.spaces.store.getState()
    if (sp.currentSpaceId && sp.detail?.spaceId !== sp.currentSpaceId)
      void client.spaces.loadDetail(sp.currentSpaceId)
  }, [client])

  const item: Item | null = listed ?? state.detail
  // biome-ignore lint/correctness/useExhaustiveDependencies: the audience is read from the spaces and models stores these select
  return useMemo(() => {
    const spaceId = item?.spaceId ?? spaces.currentSpaceId
    return {
      itemId,
      item,
      detail: gone ? null : state.detail,
      versions: state.versions,
      load: gone ? 'gone' : state.load,
      audience: shareAudience(client, spaceId),
      canUnshare: !!item && canUnshare(client, item),
      openPage() {
        if (!item) return
        void bridge.invoke('tabs.create', { input: item.url, spaceId }).catch(() => {})
        router.go({ name: 'page' })
      },
      async unshare() {
        const done = await presentUnshare(client, services.overlay, itemId)
        return done
      },
      toLedger: () => router.go({ name: 'space-home', section: 'items' }),
      retry: () => setAttempt((n) => n + 1),
    }
  }, [itemId, item, state, gone, client, bridge, router, services.overlay, spaces, models])
}
