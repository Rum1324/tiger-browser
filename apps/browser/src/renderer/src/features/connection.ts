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

export function createConnectionModel(
  client: Pick<TigerClient, 'ui'>,
  now: () => number = Date.now,
): ConnectionModel {
  const initial = client.ui.getState().connection
  const store = createStore<ConnectionModelState>({ state: initial, since: null, backAt: null })
  // A loss is a loss of a connection that existed: the first `offline` while starting is not shown
  // as lost until the socket has been online once (or the client says it is reconnecting).
  let wasOnline = initial === 'online'
  let timer: ReturnType<typeof setTimeout> | null = null
  const off = client.ui.subscribe((u) => {
    const prev = store.getState()
    // After a loss the client goes back through `connecting` on each attempt: that is reconnecting.
    const next = u.connection === 'connecting' && wasOnline ? 'reconnecting' : u.connection
    if (next === prev.state) return
    if (next === 'online') wasOnline = true
    if (isDown(next) && (wasOnline || next === 'reconnecting')) {
      store.setState({ state: next, since: prev.since ?? now(), backAt: null })
    } else if (next === 'online' && prev.since !== null) {
      store.setState({ state: next, since: null, backAt: now() })
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => store.setState({ backAt: null }), CONNECTED_MS)
    } else store.setState({ state: next })
  })
  return {
    store,
    dispose() {
      off()
      if (timer) clearTimeout(timer)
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
