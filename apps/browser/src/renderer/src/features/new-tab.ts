import type { HistoryEntry, Item, Tab } from '@tiger/shared'
import { useEffect, useMemo, useState } from 'react'
import { useServices } from '../app/context'
import { useStore } from '../lib/store'

/**
 * The new tab (DESIGN.md 11.18): what the Space shared lately (left) and what this Mac opened lately
 * (right). The history is read from the engine on this machine (`history.search`); nothing is sent.
 */
export interface NewTabView {
  recent: Item[]
  history: HistoryEntry[] | null
  /** A favicon for a history row, borrowed from an open tab of the same site (history has none). */
  faviconFor(url: string): string | null
  /** The address field takes focus when the new tab shows (typing goes there). */
  focusAddress(): void
}

export const NEW_TAB_ROWS = 6

export function useNewTab(): NewTabView {
  const { client, bridge, omnibox, engine } = useServices()
  const tabs = useStore(engine.tabs, (s) => s.value?.tabs ?? NO_TABS)
  const items = useStore(client.items.store, (s) => s.items)
  const [history, setHistory] = useState<HistoryEntry[] | null>(null)
  useEffect(() => {
    let live = true
    bridge.invoke('history.search', { query: '', limit: NEW_TAB_ROWS }).then(
      (h) => live && setHistory(h),
      () => live && setHistory([]),
    )
    return () => {
      live = false
    }
  }, [bridge])
  return useMemo(
    () => ({
      recent: items.slice(0, NEW_TAB_ROWS),
      history,
      faviconFor: (url: string) => {
        const host = hostKey(url)
        return tabs.find((t) => t.faviconUrl && hostKey(t.url) === host)?.faviconUrl ?? null
      },
      focusAddress: () => omnibox.requestFocus(),
    }),
    [items, history, omnibox, tabs],
  )
}

const NO_TABS: Tab[] = []

function hostKey(url: string): string | null {
  try {
    return new URL(url).hostname
  } catch {
    return null
  }
}
