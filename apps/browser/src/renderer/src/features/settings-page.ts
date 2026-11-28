import { PROVIDER_COMPANY } from '@tiger/client'
import type { AppInfo, GoogleConnection, ModelInfo, User } from '@tiger/shared'
import { CAPTURE_BLOCK_REASONS } from '@tiger/shared'
import { useMemo } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import { shallow, useStore } from '../lib/store'
import { popoverAt } from '../overlay/anchors'
import { presentDefaultModel, presentGoogleConnect } from './presenters'

/**
 * Settings (19, DESIGN.md 11.12 and 15.3 item 17) below the pixels: who is signed in, the Google
 * connection, the default model as the picker shows it, the app and server for the section list's
 * foot, and the actions that are not plain settings writes (sign out, Google, the model menu, the
 * protected list). Settings writes themselves go through `useSettings()`.
 */

export const SETTINGS_SECTIONS = ['general', 'privacy', 'models', 'account'] as const
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]

/** The section a route asks for, among the four drawn ones (older names map to the nearest). */
export function settingsSectionOf(section: string): SettingsSectionId {
  if ((SETTINGS_SECTIONS as readonly string[]).includes(section))
    return section as SettingsSectionId
  return section === 'spaces' || section === 'about' ? 'account' : 'general'
}

/** The categories of the built-in protected list (classify.ts), in its order. Pure. */
export function protectedCategories(): string[] {
  return CAPTURE_BLOCK_REASONS.filter((r) => r !== 'user-rule' && r !== 'scheme')
}

/** The server's host, as the section list's foot prints it. Pure. */
export function serverHost(url: string | null | undefined): string {
  if (!url) return ''
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export interface SettingsPageView {
  user: User | null
  signedIn: boolean
  google: GoogleConnection | null
  googleBusy: boolean
  defaultModel: { model: ModelInfo; company: string | null } | null
  app: AppInfo | null
  server: string
  signOut(): Promise<void>
  signIn(): void
  connectGoogle(): Promise<boolean>
  disconnectGoogle(): Promise<void>
  pickDefaultModel(): Promise<void>
  showProtectedList(): Promise<void>
}

export function presentProtectedList(s: AppServices, anchor = 'protected-list'): Promise<void> {
  const categories = protectedCategories()
  const placement = popoverAt(anchor, 'popover', 'below', 'start')
  if (placement.mode === 'popover')
    placement.size = { width: 336, height: 64 + categories.length * 30 + 48 }
  return s.overlay.open('protected-list', { categories }, placement).outcome.then(() => undefined)
}

export function useSettingsPage(): SettingsPageView {
  const s = useServices()
  const { client, engine, router } = s
  const session = useStore(
    client.session.store,
    (x) => ({ status: x.status, user: x.user }),
    shallow,
  )
  const google = useStore(
    client.google.store,
    (x) => ({ c: x.connection, phase: x.phase }),
    shallow,
  )
  const models = useStore(
    client.models.store,
    (x) => ({ models: x.models, def: x.memberDefault ?? x.serverDefault }),
    shallow,
  )
  const app = useStore(engine.app, (x) => x.info)
  const serverUrl = useStore(engine.settings, (x) => x.value?.serverUrl ?? null)
  return useMemo(() => {
    const model = models.def
      ? (models.models.find(
          (m) => m.provider === models.def?.provider && m.id === models.def?.id,
        ) ?? null)
      : null
    return {
      user: session.user,
      signedIn: session.status === 'signedIn',
      google: google.c,
      googleBusy: google.phase !== 'idle',
      defaultModel: model ? { model, company: PROVIDER_COMPANY[model.provider] } : null,
      app,
      server: serverHost(serverUrl),
      async signOut() {
        await client.session.logout()
        router.go({ name: 'sign-in' })
      },
      signIn: () => router.go({ name: 'sign-in' }),
      connectGoogle: () => presentGoogleConnect(s, 'google-connect'),
      disconnectGoogle: () => client.google.disconnect(),
      pickDefaultModel: () => presentDefaultModel(s, 'default-model'),
      showProtectedList: () => presentProtectedList(s),
    }
  }, [session, google, models, app, serverUrl, client, router, s])
}
