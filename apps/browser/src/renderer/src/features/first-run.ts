import { errorKey } from '@tiger/client'
import type { Space, SpaceHue } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import type { Notice } from '../i18n'
import { shallow, useStore } from '../lib/store'
import { firstFreeHue } from './hues'

/**
 * First run (06, DESIGN.md 5.6): after sign-in, the member creates their first Space and learns
 * the four page edges. A member who already belongs to a Space (another Mac, an accepted invite)
 * skips it: `bindFirstRun` completes it as soon as the Spaces are known.
 */

/** Complete the first run once a signed-in member has a Space. Returns the cleanup. */
export function bindFirstRun(s: AppServices): () => void {
  const check = () => {
    if (s.layout.store.getState().firstRunDone) return
    if (s.client.session.store.getState().status !== 'signedIn') return
    const sp = s.client.spaces.store.getState()
    if (sp.load.status === 'ready' && sp.list.length > 0) {
      s.layout.completeFirstRun()
      if (s.router.store.getState().route.name === 'first-run') s.router.replace({ name: 'page' })
    }
  }
  const offs = [s.client.spaces.store.subscribe(check), s.client.session.store.subscribe(check)]
  check()
  return () => {
    for (const off of offs) off()
  }
}

export interface FirstRunView {
  busy: boolean
  error: Notice | null
  /** The first colour; nothing is in use yet. */
  hue: SpaceHue
  create(name: string, hue: SpaceHue): Promise<Space | null>
  /** 「サインインせずに使う」: the browser as a plain browser. */
  skip(): void
}

export function useFirstRun(): FirstRunView {
  const { client, layout, router } = useServices()
  const s = useStore(client.spaces.store, (x) => ({ list: x.list, mutation: x.mutation }), shallow)
  return useMemo(
    () => ({
      busy: s.mutation.status === 'loading',
      error:
        s.mutation.status === 'error' && s.mutation.error
          ? { key: errorKey(s.mutation.error) }
          : null,
      hue: firstFreeHue(s.list.map((x) => x.hue)),
      async create(name, hue) {
        const space = await client.spaces.create(name, hue)
        if (space) {
          await client.spaces.select(space.id)
          layout.completeFirstRun()
          router.replace({ name: 'page' })
        }
        return space
      },
      skip() {
        layout.completeFirstRun()
        router.replace({ name: 'page' })
      },
    }),
    [s, client, layout, router],
  )
}
