import { useMemo } from 'react'
import { useServices } from '../app/context'
import { createStore, useStore, type WritableStore } from '../lib/store'

/**
 * Text handed to the ask panel's composer from elsewhere. The palette never sends (DESIGN.md 15.1
 * item 1): choosing 「スペースに聞く」 there opens the panel with the typed text in the composer, where
 * the send control names the receiving company. The composer takes the seed once (`take`).
 */
export interface ComposerSeedState {
  seed: { text: string; n: number } | null
}

export interface ComposerSeedModel {
  store: WritableStore<ComposerSeedState>
  /** Put text into the composer of the ask panel (it replaces what the panel would show next). */
  put(text: string): void
  /** The composer takes the text: returns it once, then null. */
  take(): string | null
}

export function createComposerSeed(): ComposerSeedModel {
  const store = createStore<ComposerSeedState>({ seed: null })
  let n = 0
  return {
    store,
    put(text) {
      store.setState({ seed: { text, n: ++n } })
    },
    take() {
      const s = store.getState().seed
      if (!s) return null
      store.setState({ seed: null })
      return s.text
    },
  }
}

/** For the composer: the waiting text (re-renders when one arrives) and `take`. */
export function useComposerSeed(): { text: string | null; take(): string | null } {
  const { composerSeed } = useServices()
  const seed = useStore(composerSeed.store, (s) => s.seed)
  return useMemo(
    () => ({ text: seed?.text ?? null, take: composerSeed.take }),
    [seed, composerSeed],
  )
}
