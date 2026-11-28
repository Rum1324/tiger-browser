import { PROVIDER_COMPANY } from '@tiger/client'
import type { ModelInfo } from '@tiger/shared'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useServices } from '../app/context'
import type { AppServices } from '../app/services'
import type { Notice } from '../i18n'
import { useStore } from '../lib/store'
import { useComposerSeed } from './composer-seed'
import { isDown } from './connection'
import { presentModelPicker } from './presenters'
import { type MessageView, useAskPanel, useSpaceThread } from './threads'

/**
 * What the send control of a composer says and allows (DESIGN.md 5.4, 15.1 item 1): every path that
 * sends text to a model names the company (「Anthropicに送信」); a Space-thread message without
 * @Tiger is only posted (「投稿」); while an answer streams the control becomes 「止める」. Pure.
 */
export interface SendControl {
  /** The send button's label. */
  label: Notice
  /** The text goes to a model (the company is named). */
  toModel: boolean
  canSend: boolean
  /**
   * The send control is drawn ready (ink) although the field may still be empty: the design draws
   * it so, and an empty send does nothing. Off only when sending is not possible at all.
   */
  armed: boolean
  /** The placeholder of the empty field. */
  placeholder: Notice
  /** The field cannot be typed into. */
  disabled: boolean
  /** One sentence above the composer: why sending is off. */
  note: Notice | null
}

export interface SendInput {
  /** `ask`: the private ask panel (always to the model). `space`: a Space thread. */
  mode: 'ask' | 'space'
  text: string
  /** The selected model, or null when none can be used. */
  model: ModelInfo | null
  streaming: boolean
  /** The Space's monthly token budget is used up (the last answer failed with budget_exceeded). */
  budgetExceeded: boolean
  /** Attached pages that wait for a confirmation naming the new company (15.1 item 2). */
  unconfirmed: number
  /** A post is in flight. */
  busy: boolean
  /** The server cannot be reached (20b): nothing can be sent. */
  offline?: boolean
  /** The last send got no answer and the message is not in the thread (15.2 item 12). */
  sendFailed?: boolean
}

/** A Space-thread message asks the AI when it mentions @Tiger. */
export const mentionsTiger = (text: string) => /(^|\s|　)@tiger\b/i.test(text)

export function sendControl(i: SendInput): SendControl {
  const toModel = i.mode === 'ask' || mentionsTiger(i.text)
  const company = i.model ? PROVIDER_COMPANY[i.model.provider] : null
  const label: Notice = !toModel
    ? { key: 'ask.post' }
    : company
      ? { key: 'ask.sendTo', vars: { company } }
      : { key: 'ask.sendLocal' }
  const placeholder: Notice = i.offline
    ? { key: 'ask.offlinePlaceholder' }
    : i.streaming
      ? { key: 'ask.streamingPlaceholder' }
      : i.budgetExceeded
        ? { key: 'ask.budgetPlaceholder' }
        : i.mode === 'ask'
          ? { key: 'ask.placeholder' }
          : { key: 'home.threadPlaceholder' }
  const modelOk = !!i.model?.available
  const note: Notice | null = i.offline
    ? null
    : i.sendFailed
      ? { key: 'error.send_failed' }
      : toModel && i.unconfirmed > 0
        ? { key: 'ask.unconfirmedNote' }
        : toModel && !modelOk && !i.budgetExceeded && i.text.trim()
          ? { key: 'ask.noModel' }
          : null
  const blocked = !!i.offline || (toModel && (i.budgetExceeded || !modelOk || i.unconfirmed > 0))
  return {
    label,
    toModel,
    canSend: !i.streaming && !i.busy && !blocked && i.text.trim().length > 0,
    armed: !i.streaming && !i.busy && !blocked,
    placeholder,
    disabled: !!i.offline || (i.mode === 'ask' && i.budgetExceeded),
    note,
  }
}

/** The last answer of a thread stopped on the Space's budget. Pure. */
export function budgetUsedUp(messages: readonly MessageView[]): boolean {
  const last = [...messages].reverse().find((m) => m.message.role === 'assistant')
  return last?.failure?.code === 'budget_exceeded'
}

export interface ComposerView {
  text: string
  setText(text: string): void
  control: SendControl
  /** The model button's label; null when no model is listed. */
  modelLabel: string | null
  /** The model menu is open (the button is drawn open). */
  modelOpen: boolean
  openModels(): void
  send(): Promise<void>
  streaming: boolean
  canStop: boolean
  stop(): void
}

/** The server cannot be reached (the connection line in the sidebar says since when). */
function useOffline(): boolean {
  const { connection } = useServices()
  return useStore(connection.store, (s) => isDown(s.state))
}

/** The send failed for want of an answer from the server (send_failed or network). */
function lostSend(services: AppServices): boolean {
  const code = services.client.threads.store.getState().mutation.error?.code
  return code === 'send_failed' || code === 'network'
}

function useSelectedModel(): ModelInfo | null {
  const { client } = useServices()
  return useStore(client.models.store, (s) => {
    const ref = s.selected ?? s.memberDefault ?? s.serverDefault
    return ref
      ? (s.models.find((m) => m.provider === ref.provider && m.id === ref.id) ?? null)
      : null
  })
}

/**
 * The ask panel's composer: the text (seeded from the palette's 「スペースに聞く」 when the panel
 * opens), the send control, the model menu. The text stays when sending fails (15.2 item 12).
 */
export function useAskComposer(): ComposerView {
  const services = useServices()
  const panel = useAskPanel()
  const seed = useComposerSeed()
  const model = useSelectedModel()
  const modelOpen = useStore(services.overlay.store, (s) => s.open?.surface === 'model-picker')
  const [text, setText] = useState('')
  const offline = useOffline()
  const [sendFailed, setSendFailed] = useState(false)

  // Take the palette's text once the panel is open (DESIGN.md 15.1 item 1).
  useEffect(() => {
    if (!panel.open || seed.text === null) return
    const seeded = seed.take()
    if (seeded !== null) setText(seeded)
  }, [panel.open, seed])

  const control = sendControl({
    mode: 'ask',
    text,
    model,
    streaming: !!panel.streaming,
    budgetExceeded: budgetUsedUp(panel.messages),
    unconfirmed: panel.unconfirmed.length,
    busy: panel.busy,
    offline,
    sendFailed,
  })
  const send = useCallback(async () => {
    if (!control.canSend) return
    const sent = text
    setText('')
    setSendFailed(false)
    const ok = await panel.ask(sent)
    // A failed send keeps the text (the client already reconciled a network error).
    if (!ok) {
      setText((now) => (now ? now : sent))
      setSendFailed(lostSend(services))
    }
  }, [control.canSend, text, panel, services])
  return useMemo(
    () => ({
      text,
      setText,
      control,
      modelLabel: model?.label ?? null,
      modelOpen,
      openModels: () => void presentModelPicker(services),
      send,
      streaming: !!panel.streaming,
      canStop: panel.streaming?.canStop ?? false,
      stop: () => void panel.stop(),
    }),
    [text, control, model, modelOpen, services, send, panel],
  )
}

/** The Space thread's composer: 「投稿」, or the company's name once the text mentions @Tiger. */
export function useSpaceComposer(threadId: string | null): ComposerView {
  const services = useServices()
  const thread = useSpaceThread(threadId)
  const model = useSelectedModel()
  const modelOpen = useStore(services.overlay.store, (s) => s.open?.surface === 'model-picker')
  const [text, setText] = useState('')
  const offline = useOffline()
  const [sendFailed, setSendFailed] = useState(false)
  const control = sendControl({
    mode: 'space',
    text,
    model,
    streaming: !!thread.streaming,
    budgetExceeded: budgetUsedUp(thread.messages),
    unconfirmed: 0,
    busy: thread.busy,
    offline,
    sendFailed,
  })
  const send = useCallback(async () => {
    if (!control.canSend) return
    const sent = text
    setText('')
    setSendFailed(false)
    let ok: boolean
    if (threadId) ok = await thread.post(sent, control.toModel)
    else {
      // A Space with no thread yet: the first message starts one, and Space home shows it.
      const created = await services.client.threads.createSpaceThread()
      if (created) {
        const route = services.router.store.getState().route
        if (route.name === 'space-home') services.router.replace({ ...route, threadId: created.id })
      }
      ok =
        !!created &&
        (await services.client.threads.post(created.id, sent.trim(), {
          askAi: control.toModel,
        })) !== null
    }
    if (!ok) {
      setText((now) => (now ? now : sent))
      setSendFailed(lostSend(services))
    }
  }, [control, text, thread, threadId, services])
  return useMemo(
    () => ({
      text,
      setText,
      control,
      modelLabel: model?.label ?? null,
      modelOpen,
      openModels: () => void presentModelPicker(services),
      send,
      streaming: !!thread.streaming,
      canStop: thread.streaming?.canStop ?? false,
      stop: () => void thread.stop(),
    }),
    [text, control, model, modelOpen, services, send, thread],
  )
}
