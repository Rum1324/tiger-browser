import { PROVIDER_COMPANY } from '@tiger/client'
import type { Citation, ExtractedPage } from '@tiger/shared'
import { useEffect, useRef } from 'react'
import { useServices, useT } from '../../app/context'
import { actionsAnchor, questionOf, useAnswerActions } from '../../features/answer-actions'
import { useAskLedger } from '../../features/ask-ledger'
import { useAskComposer } from '../../features/composer'
import { useModels } from '../../features/models'
import { presentModelPicker } from '../../features/presenters'
import { useActivity, useMembers } from '../../features/spaces'
import { type MessageView, useAskPanel } from '../../features/threads'
import { formatTime } from '../../lib/format'
import { LinkButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { Icon } from '../icons/Icon'
import { AnswerActionRow, Outcome } from './AnswerActions'
import { Composer } from './Composer'
import { Ledger } from './Ledger'
import { AiMessage, Halt, PersonMessage } from './Messages'

/**
 * The ask panel's body (DESIGN.md 5.4; shots 02, 11b, 12, 13a–c, 18a–c): the member's private
 * thread, then what the AI reads for the next question, then the composer. The thread scrolls and
 * keeps its end in view while an answer streams.
 */
export function AskPanelBody() {
  const t = useT()
  const panel = useAskPanel()
  const ledger = useAskLedger(panel.messages.length > 0)
  const composer = useAskComposer()
  const actions = useAnswerActions()
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Focus the composer when the panel opens (6.3).
  useEffect(() => {
    if (panel.open) inputRef.current?.focus({ preventScroll: true })
  }, [panel.open])

  return (
    <>
      <Thread panel={panel} actions={actions} sharedCount={ledger.sharedCount} />
      <Ledger view={ledger} />
      <Composer
        inputRef={inputRef}
        label={t('ask.open')}
        value={composer.text}
        onChange={composer.setText}
        placeholder={t(composer.control.placeholder.key, composer.control.placeholder.vars)}
        disabled={composer.control.disabled}
        chips={
          panel.drafts.length ? (
            <AttachChips pages={panel.drafts} onRemove={panel.removeDraft} />
          ) : null
        }
        model={
          composer.modelLabel
            ? { label: composer.modelLabel, open: composer.modelOpen, onOpen: composer.openModels }
            : null
        }
        sendLabel={t(composer.control.label.key, composer.control.label.vars)}
        canSend={composer.control.canSend}
        armed={composer.control.armed}
        onSend={() => void composer.send()}
        streaming={composer.streaming}
        canStop={composer.canStop}
        onStop={composer.stop}
        note={
          panel.mutationError
            ? t(panel.mutationError.key, panel.mutationError.vars)
            : composer.control.note
              ? t(composer.control.note.key, composer.control.note.vars)
              : null
        }
      />
    </>
  )
}

/** The private thread: people in Gothic, answers in Mincho, actions under the last answer. */
function Thread({
  panel,
  actions,
  sharedCount,
}: {
  panel: ReturnType<typeof useAskPanel>
  actions: ReturnType<typeof useAnswerActions>
  sharedCount: number
}) {
  const t = useT()
  const services = useServices()
  const models = useModels()
  const activity = useActivity()
  const members = useMembers()
  const ref = useRef<HTMLDivElement>(null)
  const last = panel.messages[panel.messages.length - 1]
  const lastText = last?.text.length ?? 0
  const owner = members.members?.find((m) => m.role === 'owner')?.user.name ?? null

  // Keep the end of the thread in view as messages arrive and the answer grows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the last message's id and length move the end
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [last?.id, lastText])

  const labelOf = (m: MessageView) =>
    m.message.model
      ? (models.groups
          .flatMap((g) => g.options)
          .find(
            (o) =>
              o.model.provider === m.message.model?.provider && o.model.id === m.message.model?.id,
          )?.model.label ?? m.message.model.id)
      : null
  const lastComplete = [...panel.messages]
    .reverse()
    .find((m) => m.message.role === 'assistant' && m.phase === 'complete')
  const exportFor = actions.exports.messageId

  if (!panel.messages.length && !panel.loading)
    return (
      <div className="thread thread--empty" ref={ref}>
        <p className="thread-empty">{t('ask.empty')}</p>
      </div>
    )
  return (
    <div className="thread" ref={ref} role="log" aria-label={t('ask.messages')}>
      {panel.hasMore ? (
        <LinkButton className="thread-older" onClick={() => void panel.loadOlder()}>
          {t('ask.loadOlder')}
        </LinkButton>
      ) : null}
      {panel.messages.map((m, i) => {
        if (m.message.role === 'user') {
          const answer = panel.messages[i + 1]
          const provider = answer?.message.model?.provider
          return (
            <PersonMessage
              key={m.id}
              m={m}
              me={m.mine}
              company={provider ? PROVIDER_COMPANY[provider] : null}
            />
          )
        }
        const question = questionOf(panel.messages, m.id)
        const showActions =
          m.phase === 'complete' && (m.id === lastComplete?.id || m.id === exportFor)
        return (
          <AiMessage
            key={m.id}
            m={m}
            modelLabel={labelOf(m)}
            attached={question?.message.attachments.length ?? 0}
            shared={sharedCount}
            onCite={(c: Citation) => panel.openCitation(c)}
            halt={
              <Halt
                code={m.failure?.code ?? (m.phase === 'aborted' ? 'ai_aborted' : null)}
                usage={activity.usage}
                owner={owner}
                onRetry={
                  question && i === panel.messages.length - 1
                    ? () => void panel.ask(question.text)
                    : undefined
                }
                onModel={() => void presentModelPicker(services)}
              />
            }
          >
            {showActions ? (
              <>
                <AnswerActionRow
                  anchor={actionsAnchor(m.id)}
                  working={actions.exports.status.state === 'working'}
                  menuOpen={actions.menuFor === m.id}
                  onPost={() => actions.postToThread(panel.threadId)}
                  onExport={() => void actions.openExport(m, question)}
                />
                {m.id === exportFor ? (
                  <Outcome
                    status={actions.exports.status}
                    onOpen={actions.openUrl}
                    onRetry={() => void actions.openExport(m, question)}
                  />
                ) : null}
              </>
            ) : null}
          </AiMessage>
        )
      })}
    </div>
  )
}

/** Pages attached to the next question (09b): dashed chips with the title, size and read time. */
function AttachChips({ pages, onRemove }: { pages: ExtractedPage[]; onRemove(i: number): void }) {
  const t = useT()
  return (
    <div className="attach-chips">
      {pages.map((p, i) => (
        <span
          className="attach-chip"
          key={`${p.url}-${p.capturedAt}`}
          data-testid="attachment-draft"
        >
          <Icon name="frame" />
          <b>{p.title}</b>
          <Byline
            parts={[
              t('ask.chars', { n: p.charCount.toLocaleString('en-US') }),
              t('ask.chipRead', { time: formatTime(p.capturedAt) }),
            ]}
          />
          <button
            type="button"
            className="st-x"
            aria-label={t('ask.chipRemove', { title: p.title })}
            onClick={() => onRemove(i)}
          >
            <Icon name="close" size={12} />
          </button>
        </span>
      ))}
    </div>
  )
}
