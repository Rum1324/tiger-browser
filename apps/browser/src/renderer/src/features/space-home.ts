import type { AuditEvent, Item, Space, SpaceMember, SpaceUsage, Thread } from '@tiger/shared'
import { useEffect, useMemo, useState } from 'react'
import { useServices } from '../app/context'
import type { SpaceHomeSection } from '../app/router'
import type { AppServices } from '../app/services'
import { type Notice, type TextKey, translator } from '../i18n'
import { shallow, useStore } from '../lib/store'
import { presentMenu } from './presenters'
import { canUnshare, presentUnshare } from './unshare'

/**
 * Space home (DESIGN.md 5.6, 9 item 1, 10.7; shots 04, 16d): three views of the Space you stand in
 * — the ledger of what it holds (台帳), its members (メンバー), and the record (記録) — beside the
 * team thread. Everything here is what every member can read.
 */
export type HomeView = 'items' | 'members' | 'activity'

/** The router's sections, as the three view tabs. Pure. */
export function homeView(section: SpaceHomeSection): HomeView {
  return section === 'members' ? 'members' : section === 'activity' ? 'activity' : 'items'
}

/** A ledger row: a shared item, or the tombstone an unshare leaves (2.5). */
export type LedgerRow =
  | { kind: 'item'; item: Item; mine: boolean; canUnshare: boolean }
  | {
      kind: 'gone'
      id: string
      title: string
      url: string | null
      /** Who unshared it, and when. */
      by: string
      at: string
      /** The last share before the unshare, from the record (when it is still in the loaded page). */
      sharedBy: string | null
      sharedAt: string | null
      mine: boolean
    }

export type LedgerFilter = 'all' | 'mine' | 'gone'

/**
 * The ledger's rows, newest change first: every item the Space holds, plus a tombstone for every
 * unshare in the record whose item is gone. Pure.
 */
export function ledgerRows(
  items: readonly Item[],
  audit: readonly AuditEvent[],
  me: { id: string | null; owner: boolean },
): LedgerRow[] {
  const live = new Set(items.map((i) => i.id))
  const rows: { at: string; row: LedgerRow }[] = items.map((item) => ({
    at: item.updatedAt,
    row: {
      kind: 'item',
      item,
      mine: item.sharedBy.id === me.id,
      canUnshare: me.owner || item.sharedBy.id === me.id,
    },
  }))
  const seen = new Set<string>()
  for (const e of audit) {
    if (e.action !== 'item.unshared' || live.has(e.target.id) || seen.has(e.target.id)) continue
    seen.add(e.target.id)
    const lastShare = audit.find(
      (x) =>
        x.target.id === e.target.id &&
        (x.action === 'item.shared' || x.action === 'item.reshared') &&
        x.at <= e.at,
    )
    rows.push({
      at: lastShare?.at ?? e.at,
      row: {
        kind: 'gone',
        id: e.target.id,
        title: e.target.title ?? '',
        url: e.target.url,
        by: e.actor.name,
        at: e.at,
        sharedBy: lastShare?.actor.name ?? null,
        sharedAt: lastShare?.at ?? null,
        mine: (lastShare?.actor.id ?? e.actor.id) === me.id,
      },
    })
  }
  return rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).map((r) => r.row)
}

/** The rows a filter and a query leave (title, person, site; case-insensitive). Pure. */
export function filterRows(rows: readonly LedgerRow[], filter: LedgerFilter, query: string) {
  const q = query.trim().toLowerCase()
  return rows.filter((r) => {
    if (filter === 'gone' && r.kind !== 'gone') return false
    if (filter === 'mine' && !r.mine) return false
    if (!q) return true
    const hay =
      r.kind === 'item'
        ? [r.item.title, r.item.sharedBy.name, r.item.url]
        : [r.title, r.by, r.sharedBy ?? '', r.url ?? '']
    return hay.some((s) => s.toLowerCase().includes(q))
  })
}

/** 「ここにあるものを読めるのは、佐伯 遥、森 拓海…」: members in join order. Pure. */
export function readerNames(members: readonly SpaceMember[]): string[] {
  return [...members].sort((a, b) => (a.joinedAt < b.joinedAt ? -1 : 1)).map((m) => m.user.name)
}

/** A share that happened while a thread was going on: a quiet row between its messages (04). */
export interface ThreadEvent {
  id: string
  at: string
  name: string
  title: string
  /** The version shared, when it is the item's current one. */
  version: number | null
  reshared: boolean
}

/**
 * The shares in the record between the first and the last message of a thread, for the event rows
 * of the team thread. Pure.
 */
export function threadEvents(
  messages: readonly { message: { createdAt: string } }[],
  audit: readonly AuditEvent[],
  items: readonly Item[],
): ThreadEvent[] {
  const first = messages[0]?.message.createdAt
  const last = messages[messages.length - 1]?.message.createdAt
  if (!first || !last) return []
  return audit
    .filter(
      (e) =>
        (e.action === 'item.shared' || e.action === 'item.reshared') &&
        e.at >= first &&
        e.at <= last,
    )
    .map((e) => {
      const item = items.find((i) => i.id === e.target.id)
      const latest = item && item.updatedAt <= e.at
      return {
        id: e.id,
        at: e.at,
        name: e.actor.name,
        title: e.target.title ?? item?.title ?? '',
        version: latest ? item.currentVersion.number : null,
        reshared: e.action === 'item.reshared',
      }
    })
    .sort((a, b) => (a.at < b.at ? -1 : 1))
}

export interface SpaceHomeView {
  space: Space | null
  view: HomeView
  setView(view: HomeView): void
  readers: string[]
  members: SpaceMember[]
  meId: string | null
  rows: LedgerRow[]
  counts: { all: number; mine: number; gone: number }
  filter: LedgerFilter
  setFilter(f: LedgerFilter): void
  query: string
  setQuery(q: string): void
  loading: boolean
  error: Notice | null
  audit: AuditEvent[]
  items: Item[]
  usage: SpaceUsage | null
  /** The Space thread in the right column (the route's, else the latest). */
  thread: Thread | null
  spaceThreads: Thread[]
  openItem(itemId: string): void
  /** 「共有を解除…」 from a row: the unshare dialog (11). */
  unshare(itemId: string): void
  /** The row's 「…」 menu: view, open the page, unshare. */
  rowMenu(row: Extract<LedgerRow, { kind: 'item' }>, anchor: string): void
  openThreadList(anchor: string): void
  invite(): void
  openEvent(e: AuditEvent): void
}

export function useSpaceHome(): SpaceHomeView {
  const services = useServices()
  const { client, router } = services
  const route = useStore(router.store, (s) => s.route)
  const section: SpaceHomeSection = route.name === 'space-home' ? route.section : 'items'
  const routeThread = route.name === 'space-home' ? (route.threadId ?? null) : null
  const space = useStore(client.spaces.store, (s) =>
    s.currentSpaceId ? (s.list.find((x) => x.id === s.currentSpaceId) ?? null) : null,
  )
  const detail = useStore(client.spaces.store, (s) => s.detail)
  const items = useStore(client.items.store, (s) => s.items)
  const itemsLoad = useStore(client.items.store, (s) => s.load)
  const activity = useStore(client.activity.store, (s) => s, shallow)
  const meId = useStore(client.session.store, (s) => s.user?.id ?? null)
  const threads = useStore(client.threads.store, (s) => s.threads)
  const [filter, setFilter] = useState<LedgerFilter>('all')
  const [query, setQuery] = useState('')

  // The members of the Space (the readers sentence, the members view) and the latest record.
  useEffect(() => {
    if (space && client.spaces.store.getState().detail?.spaceId !== space.id)
      void client.spaces.loadDetail(space.id).catch(() => {})
  }, [space, client])

  return useMemo(() => {
    const members = detail && space && detail.spaceId === space.id ? detail.members : []
    const owner = space?.myRole === 'owner'
    const all = ledgerRows(items, activity.audit, { id: meId, owner })
    const spaceThreads = threads
      .filter((t) => t.visibility === 'space')
      .sort((a, b) =>
        (a.lastMessageAt ?? a.createdAt) < (b.lastMessageAt ?? b.createdAt) ? 1 : -1,
      )
    const thread =
      (routeThread ? spaceThreads.find((t) => t.id === routeThread) : null) ??
      spaceThreads[0] ??
      null
    const go = (view: HomeView, threadId?: string) =>
      router.go({
        name: 'space-home',
        section: view,
        ...(threadId ? { threadId } : thread ? { threadId: thread.id } : {}),
      })
    return {
      space,
      view: homeView(section),
      setView: (v) => go(v),
      readers: readerNames(members),
      members,
      meId,
      rows: filterRows(all, filter, query),
      counts: {
        all: all.filter((r) => r.kind === 'item').length,
        mine: all.filter((r) => r.mine).length,
        gone: all.filter((r) => r.kind === 'gone').length,
      },
      filter,
      setFilter,
      query,
      setQuery,
      loading: itemsLoad.status === 'loading',
      error: itemsLoad.status === 'error' ? { key: 'error.internal' } : null,
      audit: activity.audit,
      items,
      usage: activity.usage,
      thread,
      spaceThreads,
      openItem: (itemId) => router.go({ name: 'item', itemId }),
      unshare: (itemId) => void presentUnshare(client, services.overlay, itemId),
      rowMenu(row, anchor) {
        void presentMenu(
          services,
          [
            { id: 'view', icon: 'reader', label: tr(services, 'sharedMenu.view') },
            { id: 'open', icon: 'arrowRight', label: tr(services, 'ledger.open') },
            ...(canUnshare(client, row.item)
              ? [
                  {
                    id: 'unshare',
                    icon: 'uncross',
                    label: tr(services, 'sharedMenu.unshare'),
                    separatorBefore: true,
                  },
                ]
              : []),
          ],
          anchor,
          'below',
          { width: 260, label: tr(services, 'home.rowActions', { title: row.item.title }) },
        ).then((id) => {
          if (id === 'view') router.go({ name: 'item', itemId: row.item.id })
          if (id === 'open')
            void services.bridge
              .invoke('tabs.create', {
                input: row.item.url,
                active: true,
                spaceId: space?.id ?? null,
              })
              .catch(() => {})
          if (id === 'unshare') void presentUnshare(client, services.overlay, row.item.id)
        })
      },
      openThreadList(anchor) {
        void presentMenu(
          services,
          [
            ...spaceThreads.map((t) => ({
              id: t.id,
              icon: 'thread',
              label: t.title || tr(services, 'thread.untitled'),
              checked: t.id === thread?.id,
            })),
            {
              id: '__new',
              icon: 'plus',
              label: tr(services, 'home.newThread'),
              separatorBefore: spaceThreads.length > 0,
            },
          ],
          anchor,
          'below',
          { width: 300, label: tr(services, 'home.threadList') },
        ).then(async (id) => {
          if (id === '__new') {
            const t = await client.threads.createSpaceThread()
            if (t) go(homeView(section), t.id)
          } else if (id) go(homeView(section), id)
        })
      },
      invite: () => router.go({ name: 'space-home', section: 'members' }),
      openEvent(e) {
        if (e.target.type === 'item' && items.some((i) => i.id === e.target.id))
          router.go({ name: 'item', itemId: e.target.id })
        else if (e.target.type === 'thread' && threads.some((t) => t.id === e.target.id))
          go('items', e.target.id)
      },
    }
  }, [
    space,
    detail,
    items,
    itemsLoad,
    activity,
    meId,
    threads,
    filter,
    query,
    section,
    routeThread,
    router,
    client,
    services,
  ])
}

/** A translated string in the current locale, for menus opened from a hook. */
function tr(s: AppServices, key: TextKey, vars?: Record<string, string>): string {
  const locale = s.engine.settings.getState().value?.locale ?? s.client.ui.getState().locale
  return translator(locale)(key, vars)
}
