import type { ConnectionState, TigerClient } from '@tiger/client'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import { createStore, shallow, useStore, type WritableStore } from '../lib/store'

/**
 * The server connection as the chrome shows it (20b, DESIGN.md 11.14): since when it has not been
 * online, and a short 「接続しました。」 once it is back. The browser itself keeps working; what
 * stops is everything that needs Tiger's server (sharing, asking, posting).
 */
export const CONNECTED_MS = 4000

export interface ConnectionModelState {
  state: ConnectionState
  /** When the connection was last lost (epoch ms); null while online. */
  since: number | null
  /** When it came back after being lost (epoch ms), for 4 s; then null. */
  backAt: number | null
}

export interface ConnectionModel {
  store: WritableStore<ConnectionModelState>
  dispose(): void
}

/** States in which the server cannot be used. `connecting` at start is not a loss. */
export const isDown = (s: ConnectionState) => s === 'offline' || s === 'reconnecting'

/** How long a first connection may take before the chrome says it cannot reach the server. */
export const CONNECT_GRACE_MS = 3000

export function createConnectionModel(
  client: Pick<TigerClient, 'ui'>,
  now: () => number = Date.now,
  graceMs = CONNECT_GRACE_MS,
): ConnectionModel {
  const initial = client.ui.getState().connection
  const store = createStore<ConnectionModelState>({ state: initial, since: null, backAt: null })
  // A loss is shown at once when a connection that existed drops. A first connection that does not
  // come up within the grace period (the server was down when Tiger started) counts as lost from
  // when it began trying.
  let wasOnline = initial === 'online'
  let backTimer: ReturnType<typeof setTimeout> | null = null
  let graceTimer: ReturnType<typeof setTimeout> | null = null
  let tryingSince: number | null = null
  const lose = (state: ConnectionState, at: number) =>
    store.setState({ state, since: store.getState().since ?? at, backAt: null })
  const off = client.ui.subscribe((u) => {
    const prev = store.getState()
    // After a loss the client goes back through `connecting` on each attempt: that is reconnecting.
    const next = u.connection === 'connecting' && wasOnline ? 'reconnecting' : u.connection
    if (next === prev.state) return
    if (next === 'online') {
      wasOnline = true
      tryingSince = null
      if (graceTimer) clearTimeout(graceTimer)
      graceTimer = null
      if (prev.since !== null) {
        store.setState({ state: next, since: null, backAt: now() })
        if (backTimer) clearTimeout(backTimer)
        backTimer = setTimeout(() => store.setState({ backAt: null }), CONNECTED_MS)
      } else store.setState({ state: next })
      return
    }
    if (next === 'unauthorized') return store.setState({ state: next })
    if (wasOnline || next === 'reconnecting') return lose(next, now())
    // Still starting up: wait out the grace period before calling it a loss.
    store.setState({ state: next })
    if (tryingSince === null) tryingSince = now()
    if (!graceTimer)
      graceTimer = setTimeout(() => {
        graceTimer = null
        const s = store.getState().state
        if (s !== 'online' && s !== 'unauthorized') lose('reconnecting', tryingSince ?? now())
      }, graceMs)
  })
  return {
    store,
    dispose() {
      off()
      if (backTimer) clearTimeout(backTimer)
      if (graceTimer) clearTimeout(graceTimer)
    },
  }
}

export interface ConnectionView extends ConnectionModelState {
  /** Sharing, asking and posting are unavailable. */
  down: boolean
}

export function useServerConnection(): ConnectionView {
  const { connection } = useServices()
  const s = useStore(connection.store, (x) => x, shallow)
  return useMemo(() => ({ ...s, down: isDown(s.state) }), [s])
}
