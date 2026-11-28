import { aiFailureKey } from '@tiger/client'
import type { Citation, SpaceUsage } from '@tiger/shared'
import type { ReactNode } from 'react'
import { useLocale, useT } from '../../app/context'
import { useNow } from '../../app/useNow'
import type { MessageView } from '../../features/threads'
import { formatTime, formatWhen } from '../../lib/format'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Cite } from '../components/Cite'
import { Seal } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { sourceLabelKey } from '../source'
import { Answer } from './Answer'

/** `@Tiger` in a person's text, marked as the mention it is (04). */
function withMentions(text: string): ReactNode[] {
  return text.split(/(@tiger\b)/i).map((part, i) =>
    /^@tiger$/i.test(part) ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: positional parts of one string
      <span className="mention" key={i}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** A person's message (DESIGN.md 5.4): avatar 24, name, time; Gothic text; the attachment line. */
export function PersonMessage({
  m,
  me,
  company = null,
}: {
  m: MessageView
  me: boolean
  /** The company the question (and its attached pages) went to: the answering model's. */
  company?: string | null
}) {
  const t = useT()
  return (
    <article
      className="msg msg--person"
      data-message={m.id}
      data-testid="message"
      data-role="user"
      data-phase={m.phase}
    >
      <header className="msg-head">
        <Avatar
          name={m.message.author.name}
          avatarUrl={m.message.author.avatarUrl}
          size={24}
          me={me}
          decorative
        />
        <span className="msg-name">{m.message.author.name}</span>
        <time dateTime={m.message.createdAt}>{formatTime(m.message.createdAt)}</time>
      </header>
      <div className="msg-text" data-testid="message-text">
        {withMentions(m.text)}
      </div>
      {m.message.attachments.map((a) => (
        <p className="msg-attach" key={a.url}>
          <Icon name="frame" />
          <span>
            {t('ask.attachedLine')
              .split('{title}')
              .map((part, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two positional parts
                <span key={i}>
                  {i > 0 ? <b>{a.title}</b> : null}
                  {part}
                </span>
              ))}
            <i className="sep">・</i>
            {t('ask.chars', { n: a.charCount.toLocaleString('en-US') })}
            {company ? (
              <>
                <i className="sep">・</i>
                {t('ask.sentTo', { company })}
              </>
            ) : null}
          </span>
        </p>
      ))}
    </article>
  )
}

/** The head of an AI message: the ink seal 虎, Tiger, the model, whose question, the time. */
export function AiHead({
  m,
  modelLabel,
  asker,
}: {
  m: MessageView
  modelLabel: string | null
  /** In a Space thread: the member who asked (`佐伯 遥の質問`). */
  asker?: string | null
}) {
  const t = useT()
  return (
    <header className="msg-head">
      <Seal ai size={24} />
      <span className="msg-name">Tiger</span>
      {modelLabel || asker ? (
        <span className="msg-model">
          {modelLabel}
          {asker ? (
            <>
              {modelLabel ? <i className="sep">・</i> : null}
              {t('thread.askedBy', { name: asker })}
            </>
          ) : null}
        </span>
      ) : null}
      <time dateTime={m.message.createdAt}>{formatTime(m.message.createdAt)}</time>
    </header>
  )
}

/**
 * Progress of an answer (DESIGN.md 5.4): what is done, with a check, and the current step with a
 * still dot. Derived from what the stream has delivered: the early source list and the attached
 * pages of the question.
 */
export function Steps({
  m,
  attached,
  shared,
}: {
  m: MessageView
  attached: number
  shared: number
}) {
  const t = useT()
  const writing = m.text.length > 0
  const done: string[] = []
  if (writing && m.citations.length)
    done.push(t('ask.step.sources', { total: shared, count: m.citations.length }))
  if (writing && attached) done.push(t('ask.step.attached', { count: attached }))
  const now = writing ? t('ask.step.writing') : t('ask.step.reading')
  return (
    <ul className="steps" aria-label={t('ask.progress')}>
      {done.map((d) => (
        <li key={d}>
          <Icon name="check" size={14} />
          {d}
        </li>
      ))}
      <li className="is-now" aria-current="step">
        <i />
        {now}
      </li>
    </ul>
  )
}

/** The source list under an answer: number, title, byline; unavailable sources say so only. */
export function Sources({
  citations,
  onOpen,
}: {
  citations: readonly Citation[]
  onOpen?(c: Citation): void
}) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  if (!citations.length) return null
  return (
    <ol className="sources" aria-label={t('ask.sources')}>
      {[...citations]
        .sort((a, b) => a.n - b.n)
        .map((c) => (
          <li
            className={c.available ? 'source' : 'source source--gone'}
            key={c.n}
            data-testid="citation"
            data-item-id={c.itemId}
            data-available={c.available}
          >
            <Cite
              n={c.n}
              gone={!c.available}
              label={t(c.available ? 'ask.citation' : 'ask.citationGone', { n: c.n })}
              onOpen={c.available && onOpen ? () => onOpen(c) : undefined}
            />
            {c.available ? (
              <button type="button" className="source-text" onClick={() => onOpen?.(c)}>
                <span className="source-title">{c.title}</span>
                <Byline
                  parts={[
                    t(sourceLabelKey(c.sourceType)),
                    c.sharedBy.name,
                    t('byline.version', { version: c.versionNumber }),
                    formatWhen(c.sharedAt, now, locale),
                  ]}
                />
              </button>
            ) : (
              <span className="source-text">
                <span className="source-title">{t('ask.sourceGone')}</span>
                <Byline parts={[t('ask.quoteGone')]} />
              </span>
            )}
            {c.available && c.quote ? <p className="source-quote">{c.quote}</p> : null}
          </li>
        ))}
    </ol>
  )
}

/** One sentence under the sources when some were unshared (11b). */
export function GoneNote({ citations }: { citations: readonly Citation[] }) {
  const t = useT()
  const gone = citations.filter((c) => !c.available).map((c) => c.n)
  if (!gone.length) return null
  return (
    <p className="answer-note">
      <Icon name="info" size={14} />
      <span>{t('ask.goneNote', { n: gone.join('、') })}</span>
    </p>
  )
}

export type HaltAction = 'retry' | 'model' | null

/** What 「もう一度」 and 「モデルを変える」 apply to (DESIGN.md 15.2 item 11). Pure. */
export function haltAction(code: string | null): HaltAction {
  switch (code) {
    case 'ai_failed':
    case 'ai_busy':
    case 'ai_timeout':
    case 'ai_interrupted':
    case 'ai_unavailable':
      return 'retry'
    case 'model_unavailable':
    case 'ai_context_too_long':
      return 'model'
    default:
      return null
  }
}

/**
 * The halt block of a failed or stopped answer (DESIGN.md 5.4, 15.2 item 11): glyph and heading,
 * the client's sentence for the code, facts, and at most one action. For the budget: the month's
 * meter and two rows from SpaceUsage.
 */
export function Halt({
  code,
  usage,
  owner,
  onRetry,
  onModel,
}: {
  code: string | null
  usage?: SpaceUsage | null
  owner?: string | null
  onRetry?(): void
  onModel?(): void
}) {
  const t = useT()
  const stopped = code === 'ai_aborted'
  const action = haltAction(code)
  const used = usage ? usage.inputTokens + usage.outputTokens : 0
  const ratio = usage?.budgetTokens ? Math.min(1, used / usage.budgetTokens) : null
  const month = usage ? new Date(usage.periodStart).getMonth() + 1 : null
  const key = aiFailureKey(code ?? 'ai_aborted')
  return (
    <>
      <div className="halt" role={stopped ? 'status' : 'alert'}>
        <div className="halt-head">
          <Icon name={stopped ? 'stop' : 'warn'} />
          {t(stopped ? 'ask.halt.stopped' : 'ask.halt.failed')}
        </div>
        <p>{t(key)}</p>
        {code === 'budget_exceeded' && usage ? (
          <>
            {ratio !== null ? (
              <div
                className="halt-meter"
                role="img"
                aria-label={t('ask.halt.meter', { pct: Math.round(ratio * 100) })}
              >
                <i style={{ width: `${Math.round(ratio * 100)}%` }} />
              </div>
            ) : null}
            <div className="halt-row">
              <span>{t('ask.halt.month', { month: month ?? '' })}</span>
              <span>
                {usage.budgetTokens
                  ? t('activity.tokens', {
                      used: used.toLocaleString('en-US'),
                      budget: usage.budgetTokens.toLocaleString('en-US'),
                    })
                  : t('activity.unlimited')}
              </span>
            </div>
            {owner ? (
              <div className="halt-row">
                <span>{t('ask.halt.owner')}</span>
                <span>{owner}</span>
              </div>
            ) : null}
          </>
        ) : null}
        {action === 'retry' && onRetry ? (
          <div className="halt-actions">
            <Button size="sm" icon="retry" onClick={onRetry}>
              {t('ask.halt.retry')}
            </Button>
          </div>
        ) : null}
        {action === 'model' && onModel ? (
          <div className="halt-actions">
            <Button size="sm" icon="swap" onClick={onModel} data-overlay-anchor="halt-model">
              {t('ask.halt.model')}
            </Button>
          </div>
        ) : null}
      </div>
      {code === 'budget_exceeded' ? (
        <p className="answer-note">
          <Icon name="info" size={14} />
          <span>{t('ask.halt.notSent')}</span>
        </p>
      ) : null}
    </>
  )
}

/** An AI message: head, progress while it streams, the answer, a halt, sources, then `children`. */
export function AiMessage({
  m,
  modelLabel,
  asker,
  attached = 0,
  shared = 0,
  onCite,
  halt,
  children,
}: {
  m: MessageView
  modelLabel: string | null
  asker?: string | null
  /** Pages attached to the question this answers (the progress steps name them). */
  attached?: number
  /** Items the Space holds (the first progress step counts from them). */
  shared?: number
  onCite?(c: Citation): void
  halt?: ReactNode
  children?: ReactNode
}) {
  const streaming = m.phase === 'streaming'
  const ended = m.phase === 'failed' || m.phase === 'aborted'
  return (
    <article
      className="msg msg--ai"
      data-message={m.id}
      data-testid="message"
      data-role="assistant"
      data-phase={m.phase}
      aria-busy={streaming || undefined}
    >
      <AiHead m={m} modelLabel={modelLabel} asker={asker} />
      {streaming ? <Steps m={m} attached={attached} shared={shared} /> : null}
      <Answer
        text={m.text}
        citations={m.citations}
        onCite={onCite}
        caret={streaming}
        testId="message-text"
      />
      {ended ? halt : null}
      {streaming ? null : (
        <>
          <Sources citations={m.citations} onOpen={onCite} />
          <GoneNote citations={m.citations} />
        </>
      )}
      {children}
    </article>
  )
}
