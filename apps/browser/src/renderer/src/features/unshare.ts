import { errorKey, type TigerClient } from '@tiger/client'
import type { Item, SourceType, SpaceHue } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { Notice } from '../i18n'
import { stageModal } from '../overlay/anchors'
import type { OverlayHost } from '../overlay/host'

/**
 * Unsharing (DESIGN.md U-M9, shot 11): a dialog that says what disappears (the text and every
 * version, the search data, the quoted passages) and what remains (the ledger entry, the citation
 * numbers, the original page), and what cannot be taken back. Only the sharer or an owner may do it;
 * the server checks again. Nothing is deleted before the member confirms.
 */
export interface UnshareProps {
  title: string
  space: { name: string; hue: SpaceHue }
  sharedBy: string
  version: number
  versionCount: number
  updatedAt: string
  sourceType: SourceType
  busy: boolean
  error: Notice | null
}

export type UnshareEvent = { type: 'confirm' } | { type: 'cancel' }

/** Whether this member may unshare an item: the one who shared it, or an owner of its Space. */
export function canUnshare(client: TigerClient, item: Pick<Item, 'sharedBy' | 'spaceId'>): boolean {
  const me = client.session.store.getState().user
  const space = client.spaces.store.getState().list.find((s) => s.id === item.spaceId)
  return !!me && (item.sharedBy.id === me.id || space?.myRole === 'owner')
}

async function findItem(client: TigerClient, itemId: string): Promise<Item | null> {
  const listed = client.items.store.getState().items.find((i) => i.id === itemId)
  if (listed) return listed
  try {
    return await client.items.detail(itemId)
  } catch {
    return null
  }
}

/** Open the unshare dialog for an item; resolves true when it was unshared. */
export async function presentUnshare(
  client: TigerClient,
  overlay: OverlayHost,
  itemId: string,
): Promise<boolean> {
  const item = await findItem(client, itemId)
  const space = item
    ? client.spaces.store.getState().list.find((s) => s.id === item.spaceId)
    : undefined
  if (!item || !space) return false
  const base = {
    title: item.title,
    space: { name: space.name, hue: space.hue },
    sharedBy: item.sharedBy.name,
    version: item.currentVersion.number,
    versionCount: item.versionCount,
    updatedAt: item.updatedAt,
    sourceType: item.sourceType,
  }
  let done = false
  const handle = overlay.open('unshare', { ...base, busy: false, error: null }, stageModal(), {
    async onEvent(e) {
      if (e.type === 'cancel') return handle.close('closed')
      handle.update({ ...base, busy: true, error: null })
      done = await client.items.unshare(itemId)
      if (done) return handle.close('closed')
      const m = client.items.store.getState().mutation
      handle.update({
        ...base,
        busy: false,
        error: { key: m.error ? errorKey(m.error) : 'error.network' },
      })
    },
  })
  await handle.outcome
  return done
}

export function useUnshare() {
  const { client, overlay } = useServices()
  return useMemo(
    () => ({
      present: (itemId: string) => presentUnshare(client, overlay, itemId),
      allowed: (item: Pick<Item, 'sharedBy' | 'spaceId'>) => canUnshare(client, item),
    }),
    [client, overlay],
  )
}
