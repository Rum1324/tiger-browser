import { tabLookupKey, type UrlShareState } from '@tiger/client'
import {
  canonicalUrl,
  type ExtractedPage,
  type Item,
  type PermissionRequest,
  type SitePermission,
  type Space,
  type SpaceHue,
  type Tab,
  type TabsState,
  type User,
} from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import { shallow, useStore } from '../lib/store'
import { type StaleStatus, staleKey } from './page-share'

/**
 * The sidebar of DESIGN.md 2.4 and 5.1: the shelf (what the Space holds, as records with bylines)
 * above the pocket (every tab of this window, in the member's order, never moved by sharing).
 * Each tab carries the mark of its URL from the local item index; nothing here is sent anywhere.
 */

/** The mark at the end of a tab row (2.2): what the Space this window is in holds of its URL. */
export type TabShareMark =
  | { kind: 'fresh'; hue: SpaceHue; name: string }
  | { kind: 'stale'; hue: SpaceHue; name: string }
  | { kind: 'elsewhere'; hue: SpaceHue; name: string }
  | { kind: 'blocked' }
  | null

export interface SidebarTab {
  tab: Tab
  active: boolean
  mark: TabShareMark
  /** Attached to the next question (dashed glyph). */
  attached: boolean
  /** A site permission request waits in this tab (its glyph with a dot, 9 item 8). */
  asks: SitePermission | null
}

export interface ShelfItem {
  item: Item
  /** The item the active tab shows (filled row, 2.3 rule 8). */
  current: boolean
}

export interface SidebarView {
  privateWindow: boolean
  signedIn: boolean
  space: Space | null
  spaces: Space[]
  me: User | null
  /** Newest change first, at most `shelfRows`. */
  shelf: ShelfItem[]
  shelfCount: number
  pins: SidebarTab[]
  tabs: SidebarTab[]
  /** Every tab of the window (pins included). */
  tabCount: number
}

export interface SidebarInput {
  tabs: TabsState | null
  byUrl: UrlShareState['byUrl']
  space: Space | null
  spaces: readonly Space[]
  items: readonly Item[]
  stale: Record<string, StaleStatus>
  attached: readonly ExtractedPage[]
  permissions: readonly PermissionRequest[]
  me: User | null
  signedIn: boolean
  shelfRows: number
}

/** The default height of the shelf, in rows (2.4: four, draggable from two to eight). */
export const SHELF_ROWS = 4
/** Pinned tabs drawn as tiles in one row (5.1). */
export const PIN_TILES = 6

export function tabMark(
  tab: Tab,
  input: Pick<SidebarInput, 'byUrl' | 'space' | 'spaces' | 'stale'>,
): TabShareMark {
  if (tab.isPrivate) return null
  if (!tab.capture.allowed) return tab.capture.reason === 'scheme' ? null : { kind: 'blocked' }
  const key = tabLookupKey(tab)
  if (!key) return null
  const locations = input.byUrl[key]?.locations ?? []
  const space = input.space
  const here = space ? locations.find((l) => l.spaceId === space.id) : undefined
  if (space && here) {
    const stale = input.stale[staleKey(tab.id, key, here.contentHash)] === 'stale'
    return { kind: stale ? 'stale' : 'fresh', hue: space.hue, name: space.name }
  }
  for (const l of locations) {
    const other = input.spaces.find((s) => s.id === l.spaceId)
    if (other) return { kind: 'elsewhere', hue: other.hue, name: other.name }
  }
  return null
}

/** The sidebar's rows from plain inputs. Pure: tested directly. */
export function sidebarView(i: SidebarInput): SidebarView {
  const state = i.tabs
  const attachedKeys = new Set(i.attached.map((p) => canonicalUrl(p.url)))
  const row = (tab: Tab): SidebarTab => {
    const key = tabLookupKey(tab)
    return {
      tab,
      active: tab.id === state?.activeTabId,
      mark: tabMark(tab, i),
      attached: !!key && attachedKeys.has(key),
      asks: i.permissions.find((p) => p.tabId === tab.id)?.permission ?? null,
    }
  }
  const all = state?.tabs ?? []
  const active = all.find((t) => t.id === state?.activeTabId) ?? null
  const activeKey = active ? tabLookupKey(active) : null
  const shelf = i.items.slice(0, i.shelfRows).map((item) => ({
    item,
    current: !!activeKey && canonicalUrl(item.url) === activeKey,
  }))
  return {
    privateWindow: state?.privateWindow ?? false,
    signedIn: i.signedIn,
    space: i.space,
    spaces: [...i.spaces],
    me: i.me,
    shelf,
    shelfCount: i.space?.itemCount ?? i.items.length,
    pins: all
      .filter((t) => t.pinned)
      .slice(0, PIN_TILES)
      .map(row),
    tabs: all.filter((t) => !t.pinned).map(row),
    tabCount: all.length,
  }
}

const NO_PAGES: ExtractedPage[] = []

export function useSidebar(): SidebarView {
  const { engine, client, pageShare, permissions } = useServices()
  const tabs = useStore(engine.tabs, (s) => s.value)
  const byUrl = useStore(client.urlShare.store, (s) => s.byUrl)
  const { list, currentSpaceId } = useStore(
    client.spaces.store,
    (s) => ({ list: s.list, currentSpaceId: s.currentSpaceId }),
    shallow,
  )
  const items = useStore(client.items.store, (s) => s.items)
  const stale = useStore(pageShare.store, (s) => s.stale)
  const attached = useStore(client.threads.store, (s) =>
    s.privateThreadId ? (s.drafts[s.privateThreadId] ?? NO_PAGES) : NO_PAGES,
  )
  const queue = useStore(permissions.store, (s) => s.queue)
  const { user, status } = useStore(
    client.session.store,
    (s) => ({ user: s.user, status: s.status }),
    shallow,
  )
  return useMemo(
    () =>
      sidebarView({
        tabs,
        byUrl,
        space: list.find((s) => s.id === currentSpaceId) ?? null,
        spaces: list,
        items,
        stale,
        attached,
        permissions: queue,
        me: user,
        signedIn: status === 'signedIn',
        shelfRows: SHELF_ROWS,
      }),
    [tabs, byUrl, list, currentSpaceId, items, stale, attached, queue, user, status],
  )
}
