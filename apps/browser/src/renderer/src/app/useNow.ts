import { useSyncExternalStore } from 'react'

/** Re-render once a minute so relative dates (今日 / 昨日) stay right. */
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null
let now = Date.now()

function subscribe(cb: () => void) {
  listeners.add(cb)
  if (!timer)
    timer = setInterval(() => {
      now = Date.now()
      for (const l of listeners) l()
    }, 60_000)
  return () => {
    listeners.delete(cb)
    if (!listeners.size && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

/** The current time in epoch ms, refreshed every minute. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  )
}
