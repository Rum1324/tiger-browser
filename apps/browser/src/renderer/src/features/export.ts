import { answerToMarkdown, googleExportKey, googleFlowKey } from '@tiger/client'
import type { GoogleConnection } from '@tiger/shared'
import { useCallback, useMemo } from 'react'
import { useServices, useT } from '../app/context'
import type { Notice } from '../i18n'
import { shallow, useStore } from '../lib/store'
import type { MessageView } from './threads'

/**
 * Exits: push finished work out (connectors are exits; no two-way sync). An answer goes out as
 * Markdown with its numbered sources, to a Google Doc in the member's own Drive (tokens stay in the
 * engine; the server only records that it happened), to a file, or to the clipboard.
 */
export type ExportStatus =
  | { state: 'idle' }
  | { state: 'working'; target: 'google' | 'file' | 'copy' }
  | {
      state: 'done'
      target: 'google'
      url: string
      notice: Notice
      /** The document's title, when it was made, and whether the Space's record was written. */
      title: string
      at: string
      recorded: boolean
      email: string | null
    }
  | { state: 'done'; target: 'file'; path: string; notice: Notice; at: string }
  | { state: 'done'; target: 'copy'; notice: Notice; at: string }
  | { state: 'cancelled' }
  | { state: 'error'; target: 'google' | 'file' | 'copy'; error: Notice }

export interface ExportView {
  status: ExportStatus
  /** The answer the status belongs to (the outcome block is drawn under it). */
  messageId: string | null
  google: GoogleConnection | null
  googlePhase: 'idle' | 'connecting' | 'disconnecting'
  googleError: Notice | null
  /** An answer (with its sources) as Markdown. */
  markdownOf(message: MessageView): string
  toGoogleDoc(input: { title: string; message: MessageView }): Promise<boolean>
  toFile(input: { title: string; message: MessageView }): Promise<boolean>
  copy(message: MessageView): Promise<boolean>
  connectGoogle(): Promise<boolean>
  cancelGoogle(): Promise<void>
  disconnectGoogle(): Promise<void>
  reset(): void
}

/** A file name from a title: no path separators or control characters, at most 80 characters. */
export function fileNameOf(title: string): string {
  const cleaned = title
    // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is removed
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return (cleaned || 'tiger').slice(0, 80)
}

export function useExport(): ExportView {
  const { client, askUi } = useServices()
  const t = useT()
  const { exportStatus: status, exportMessageId: messageId } = useStore(
    askUi,
    (s) => ({ exportStatus: s.exportStatus, exportMessageId: s.exportMessageId }),
    shallow,
  )
  const setStatus = useCallback(
    (next: ExportStatus, id?: string | null) =>
      askUi.setState(
        id === undefined ? { exportStatus: next } : { exportStatus: next, exportMessageId: id },
      ),
    [askUi],
  )
  const g = useStore(client.google.store, (s) => s, shallow)
  const spaceId = useStore(client.spaces.store, (s) => s.currentSpaceId)

  const markdownOf = useCallback(
    (m: MessageView) => answerToMarkdown(m.text, m.citations, t('export.sourcesHeading')),
    [t],
  )

  return useMemo(
    () => ({
      status,
      messageId,
      google: g.connection,
      googlePhase: g.phase,
      googleError: g.error ? { key: googleFlowKey(g.error) } : null,
      markdownOf,
      async toGoogleDoc({ title, message }) {
        if (!spaceId) return false
        setStatus({ state: 'working', target: 'google' }, message.id)
        const docTitle = title.slice(0, 300) || 'Tiger'
        const r = await client.exports.googleDoc({
          spaceId,
          title: docTitle,
          markdown: markdownOf(message),
          messageId: message.id,
        })
        if (r.ok)
          setStatus({
            state: 'done',
            target: 'google',
            url: r.url,
            notice: { key: 'export.done' },
            title: docTitle,
            at: new Date().toISOString(),
            recorded: r.recordError === null,
            email: client.google.store.getState().connection?.email ?? null,
          })
        else
          setStatus({ state: 'error', target: 'google', error: { key: googleExportKey(r.error) } })
        return r.ok
      },
      async toFile({ title, message }) {
        setStatus({ state: 'working', target: 'file' }, message.id)
        try {
          const path = await client.exports.saveFile({
            suggestedName: fileNameOf(title),
            content: markdownOf(message),
            extension: 'md',
          })
          setStatus(
            path
              ? {
                  state: 'done',
                  target: 'file',
                  path,
                  notice: { key: 'export.saved' },
                  at: new Date().toISOString(),
                }
              : { state: 'cancelled' },
          )
          return !!path
        } catch {
          setStatus({ state: 'error', target: 'file', error: { key: 'error.internal' } })
          return false
        }
      },
      async copy(message) {
        setStatus({ state: 'working', target: 'copy' }, message.id)
        try {
          await client.exports.copyMarkdown(markdownOf(message))
          setStatus({
            state: 'done',
            target: 'copy',
            notice: { key: 'export.copied' },
            at: new Date().toISOString(),
          })
          return true
        } catch {
          setStatus({ state: 'error', target: 'copy', error: { key: 'error.internal' } })
          return false
        }
      },
      connectGoogle: () => client.google.connect(),
      cancelGoogle: () => client.google.cancel(),
      disconnectGoogle: () => client.google.disconnect(),
      reset: () => setStatus({ state: 'idle' }, null),
    }),
    [status, messageId, setStatus, g, spaceId, client, markdownOf],
  )
}
