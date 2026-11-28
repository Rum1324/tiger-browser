import { createContext, type ReactNode, useContext } from 'react'
import { type Translate, translator } from '../../i18n'

/**
 * The overlay view has no @tiger/client and no services: its locale comes from the engine settings
 * (OverlayApp) and reaches the designed surfaces through this context.
 */
const OverlayTranslate = createContext<Translate>(translator('ja'))

export function OverlayTextProvider({ t, children }: { t: Translate; children: ReactNode }) {
  return <OverlayTranslate.Provider value={t}>{children}</OverlayTranslate.Provider>
}

/** `t()` inside an overlay surface. */
export function useOverlayT(): Translate {
  return useContext(OverlayTranslate)
}
