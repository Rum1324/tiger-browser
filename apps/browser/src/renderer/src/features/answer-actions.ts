import { useMemo, useState } from 'react'
import { useServices } from '../app/context'
import { type ExportView, useExport } from './export'
import { presentExportMenu, presentGoogleConnect } from './presenters'
import { shareThreadActions } from './share-thread'
import type { MessageView } from './threads'

/** The overlay anchor of an answer's action row (the export menu and 18b sit under it). */
export const actionsAnchor = (messageId: string) => `answer-actions-${messageId}`

/**
 * The question an answer belongs to: the person's message right before it. Its text is the title
 * of an export (at most 300 characters, DESIGN.md 11.11). Pure.
 */
export function questionOf(messages: readonly MessageView[], answerId: string): MessageView | null {
  const i = messages.findIndex((m) => m.id === answerId)
  for (let j = i - 1; j >= 0; j--) {
    const m = messages[j]
    if (m && m.message.role === 'user') return m
  }
  return null
}

export interface AnswerActions {
  exports: ExportView
  /** The answer whose export menu (or Google popover) is open: its button is drawn open. */
  menuFor: string | null
  /**
   * 「書き出す ▾」: the export menu under the action row (18a). Google: straight to the member's
   * Drive when connected, else the connect popover first (18b) and the export once connected.
   */
  openExport(answer: MessageView, question: MessageView | null): Promise<void>
  /**
   * 「スレッドに投稿」: a private answer reaches the Space only through the thread sheet (17), where the
   * member sees exactly what members will read; there is no other way out of a private thread.
   */
  postToThread(threadId: string | null): void
  /** Open an exported document in a new tab of this Space (it stays on this Mac until shared). */
  openUrl(url: string): void
}

export function useAnswerActions(): AnswerActions {
  const services = useServices()
  const exports = useExport()
  const [menuFor, setMenuFor] = useState<string | null>(null)
  return useMemo(
    () => ({
      exports,
      menuFor,
      async openExport(answer, question) {
        const anchor = actionsAnchor(answer.id)
        setMenuFor(answer.id)
        const target = await presentExportMenu(services, anchor)
        if (target !== 'google') setMenuFor(null)
        if (!target) return
        const title = (question?.text ?? '').trim()
        if (target === 'copy') {
          await exports.copy(answer)
          return
        }
        if (target === 'file') {
          await exports.toFile({ title, message: answer })
          return
        }
        const g = services.client.google.store.getState().connection
        const connected =
          !!g?.configured && (g.connected || (await presentGoogleConnect(services, anchor)))
        setMenuFor(null)
        if (connected) await exports.toGoogleDoc({ title, message: answer })
      },
      postToThread(threadId) {
        void shareThreadActions(services.client, services.overlay).present(threadId)
      },
      openUrl(url) {
        void services.bridge
          .invoke('tabs.create', {
            input: url,
            active: true,
            spaceId: services.client.spaces.store.getState().currentSpaceId,
          })
          .catch(() => {})
      },
    }),
    [services, exports, menuFor],
  )
}
