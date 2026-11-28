import type { EngineBridge, Locale } from '@tiger/shared'
import { createContext, type ReactNode, useContext } from 'react'
import { type Translate, translator } from '../../i18n'

/**
 * The overlay view has no @tiger/client and no services: its locale comes from the engine settings
 * (OverlayApp) and reaches the designed surfaces through this context.
 */
const OverlayTranslate = createContext<Translate>(translator('ja'))

/**
 * The overlay view's own engine bridge, for the surfaces that read the engine directly (the
 * palette's suggestions, the downloads list). Never the client: nothing here talks to the server.
 */
const OverlayBridge = createContext<Pick<EngineBridge, 'invoke' | 'on'> | null>(null)
const OverlayLocale = createContext<Locale>('ja')

export function OverlayTextProvider({
  t,
  bridge,
  locale = 'ja',
  children,
}: {
  t: Translate
  bridge?: Pick<EngineBridge, 'invoke' | 'on'>
  locale?: Locale
  children: ReactNode
}) {
  return (
    <OverlayBridge.Provider value={bridge ?? null}>
      <OverlayLocale.Provider value={locale}>
        <OverlayTranslate.Provider value={t}>{children}</OverlayTranslate.Provider>
      </OverlayLocale.Provider>
    </OverlayBridge.Provider>
  )
}

/** The locale of the overlay view (dates in bylines). */
export function useOverlayLocale(): Locale {
  return useContext(OverlayLocale)
}

/** `t()` inside an overlay surface. */
export function useOverlayT(): Translate {
  return useContext(OverlayTranslate)
}

/** The engine bridge inside an overlay surface (null in a test that gives none). */
export function useOverlayBridge(): Pick<EngineBridge, 'invoke' | 'on'> | null {
  return useContext(OverlayBridge)
}
