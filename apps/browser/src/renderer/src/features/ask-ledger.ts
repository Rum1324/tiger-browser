import type { Space } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import { shallow, useStore } from '../lib/store'
import { type PageShareState, usePageShare, usePageShareActions } from './page-share'

/**
 * What the AI reads for the next question (DESIGN.md 5.4, C-M6): the Space's items, this page (its
 * state, or attached to this question only), and the other tabs, which are never read.
 */
export interface AskLedgerView {
  space: Space | null
  folded: boolean
  setFolded(folded: boolean): void
  sharedCount: number
  /** How many members shared what the Space holds. */
  sharers: number
  page: PageShareState
  /** The title of the active tab (the attached row names it). */
  pageTitle: string
  /** When the attached copy of this page was read. */
  attachedAt: string | null
  attachmentCount: number
  /** Ordinary tabs of this window other than the active one: never read. */
  otherTabs: number
  openShared(): void
  attach(): void
  detach(): void
}

/** Ordinary (not pinned) tabs other than the active one. Pure. */
export function otherTabCount(
  tabs: readonly { id: string; pinned: boolean }[],
  activeTabId: string | null,
): number {
  return tabs.filter((t) => !t.pinned && t.id !== activeTabId).length
}

export function useAskLedger(hasMessages: boolean): AskLedgerView {
  const { client, engine, router, askUi } = useServices()
  const page = usePageShare()
  const actions = usePageShareActions()
  const choice = useStore(askUi, (s) => s.ledgerFolded)
  const items = useStore(client.items.store, (s) => s.items)
  const space = useStore(client.spaces.store, (s) =>
    s.currentSpaceId ? (s.list.find((x) => x.id === s.currentSpaceId) ?? null) : null,
  )
  const tabs = useStore(
    engine.tabs,
    (s) => ({ tabs: s.value?.tabs ?? [], active: s.value?.activeTabId ?? null }),
    shallow,
  )
  const drafts = useStore(client.threads.store, (s) =>
    s.privateThreadId ? s.drafts[s.privateThreadId] : undefined,
  )
  return useMemo(() => {
    const active = tabs.tabs.find((t) => t.id === tabs.active) ?? null
    const attachedCopy = drafts?.find((p) => active && p.url === active.url) ?? drafts?.[0] ?? null
    return {
      space,
      folded: choice ?? hasMessages,
      setFolded: (folded) => askUi.setState({ ledgerFolded: folded }),
      sharedCount: items.length,
      sharers: new Set(items.map((i) => i.sharedBy.id)).size,
      page,
      pageTitle: active?.title ?? '',
      attachedAt: page.attached ? (attachedCopy?.capturedAt ?? null) : null,
      attachmentCount: drafts?.length ?? 0,
      otherTabs: otherTabCount(tabs.tabs, tabs.active),
      openShared: () => router.go({ name: 'space-home', section: 'items' }),
      attach: () => void actions.attach(),
      detach: () => actions.detach(),
    }
  }, [space, choice, hasMessages, askUi, items, page, tabs, drafts, router, actions])
}
