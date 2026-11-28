import type { Citation, Message } from '@tiger/shared'
import type { ShareThreadSheetProps, ShareThreadView } from '../../features/share-thread'
import { formatTime } from '../../lib/format'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Cite } from '../components/Cite'
import { Choice } from '../components/Field'
import { Seal, sealChar } from '../components/Seal'
import { Sheet, SheetFoot, SheetMain, SheetSide, SideSection } from '../components/Sheet'
import { Icon } from '../icons/Icon'
import { AnswerBody } from '../panel/Answer'
import { Who } from './sheet-parts'
import { useOverlayT } from './text'

type Deciding = Extract<ShareThreadView, { phase: 'deciding' }>

/** One question with the answers that follow it, as the sheet draws a block (10.8). */
export interface Exchange {
  question: Message
  answers: Message[]
  /** The question had a page attached: it must be decided, and it carries the dashed line. */
  attached: boolean
  /** 'in' / 'out', or null while an attached question is undecided. */
  decision: 'in' | 'out' | null
}

/** The blocks of the sheet, in thread order. Messages before the first question are dropped. Pure. */
export function exchangesOf(d: Deciding): Exchange[] {
  const out: Exchange[] = []
  for (const m of d.messages) {
    if (m.role === 'user') {
      const q = d.questions.find((x) => x.question.id === m.id)
      out.push({
        question: m,
        answers: [],
        attached: !!q,
        decision: q
          ? q.decision === null
            ? null
            : q.decision === 'include'
              ? 'in'
              : 'out'
          : d.excluded.includes(m.id)
            ? 'out'
            : 'in',
      })
    } else out[out.length - 1]?.answers.push(m)
  }
  return out
}

/** The counts of the sub line: from how many, sharing how many, undecided, left out. Pure. */
export function exchangeCounts(blocks: readonly Exchange[]) {
  const size = (b: Exchange) => 1 + b.answers.length
  const total = blocks.reduce((n, b) => n + size(b), 0)
  const undecided = blocks.filter((b) => b.decision === null).reduce((n, b) => n + size(b), 0)
  const out = blocks.filter((b) => b.decision === 'out').reduce((n, b) => n + size(b), 0)
  const undecidedBlocks = blocks.filter((b) => b.decision === null).length
  return { total, count: total - undecided - out, undecided, out, undecidedBlocks }
}

/**
 * Sharing a private thread with the Space (17, 17b; DESIGN.md 10.8, 11.10): the thread as members
 * will see it, one block per question with its answers, each with its choice; a question built
 * from an attached page has no default and the confirm button stays off until every one is decided.
 * On the right, the Space side: where it goes, who reads it, what is not shared, what happens after.
 */
export function ShareThreadSheet() {
  const t = useOverlayT()
  const api = useOverlaySurface('share-thread')
  const p = api.props as ShareThreadSheetProps
  const view = p.view
  const d = view.phase === 'deciding' ? view : p.last
  const frozen = view.phase !== 'deciding'
  const blocks = d ? exchangesOf(d) : []
  const c = exchangeCounts(blocks)
  const sending = view.phase === 'sending'
  const ready = view.phase === 'deciding' && view.ready
  const sources = (answers: Message[]) => {
    const seen = new Map<number, Citation>()
    for (const a of answers) for (const ci of a.citations) if (!seen.has(ci.n)) seen.set(ci.n, ci)
    return [...seen.values()].sort((a, b) => a.n - b.n)
  }
  const foot =
    view.phase === 'error' ? (
      <span className="foot-error">
        <Icon name="warn" size={14} />
        {t(view.error.key, view.error.vars)}
      </span>
    ) : sending ? (
      t('shareThread.sending')
    ) : !d ? (
      t('shareThread.loading')
    ) : c.undecidedBlocks ? (
      t('shareThread.blocked', { n: c.undecidedBlocks })
    ) : c.count === 0 ? (
      t('shareThread.nothingToShare')
    ) : (
      t('shareThread.ready', { count: c.count })
    )
  const readers = p.audience.readers
  return (
    <Sheet
      label={t('shareThread.title')}
      hue={p.space?.hue}
      className="sheet--thread"
      testId="share-thread-dialog"
    >
      <SheetMain
        title={t('shareThread.heading')}
        sub={
          d ? (
            <Byline
              parts={[
                t('shareThread.summary.from', { total: c.total }),
                t('shareThread.summary.count', { count: c.count }),
                c.undecided ? t('shareThread.summary.undecided', { n: c.undecided }) : null,
                c.out ? t('shareThread.summary.out', { n: c.out }) : null,
              ]}
            />
          ) : null
        }
      >
        <div className="xchgs" role="document" aria-label={t('shareThread.blocks')}>
          {!d ? <p className="xchgs-loading">{t('shareThread.loading')}</p> : null}
          {blocks.map((b) => {
            const page = b.question.attachments[0]
            const attachedNote = page
              ? t('shareThread.attached', {
                  title: page.title,
                  chars: page.charCount.toLocaleString('en-US'),
                })
              : null
            const src = sources(b.answers)
            return (
              <section
                key={b.question.id}
                data-testid="share-thread-question"
                data-message-id={b.question.id}
                data-attached={b.attached}
                data-decision={b.decision ?? 'none'}
                className={[
                  'xchg',
                  b.attached ? 'xchg--attached' : '',
                  b.decision === 'out' ? 'is-out' : '',
                  b.decision === null ? 'is-undecided' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <header className="xchg-head">
                  <span className="xchg-kind">
                    {b.attached ? <Icon name="frame" /> : null}
                    {t(b.attached ? 'shareThread.attachedQuestion' : 'shareThread.plain')}
                  </span>
                  <Byline parts={[formatTime(b.question.createdAt)]} />
                  <span className="grow" />
                  <Choice
                    label={t('shareThread.choiceLabel')}
                    value={b.decision}
                    undecidedLabel={t('shareThread.choose')}
                    disabled={frozen}
                    options={[
                      { value: 'in', label: t('shareThread.include') },
                      { value: 'out', label: t('shareThread.exclude') },
                    ]}
                    onChange={(v) =>
                      api.emit(
                        b.attached
                          ? {
                              type: 'decide',
                              questionId: b.question.id,
                              decision: v === 'in' ? 'include' : 'exclude',
                            }
                          : { type: 'exclude', messageId: b.question.id, excluded: v === 'out' },
                      )
                    }
                  />
                </header>
                {b.decision === 'out' ? (
                  <p className="xchg-gone">
                    {page ? (
                      <>
                        {t('shareThread.outLine', { title: page.title })}
                        <i className="sep">・</i>
                      </>
                    ) : null}
                    {b.question.content}
                  </p>
                ) : (
                  <>
                    <div className="xchg-body">
                      <div className="x-msg">
                        <Avatar
                          name={b.question.author.name}
                          avatarUrl={b.question.author.avatarUrl}
                          size={20}
                          decorative
                        />
                        <div className="x-text">{b.question.content}</div>
                      </div>
                      {b.answers.map((a) => (
                        <div className="x-msg x-msg--ai" key={a.id}>
                          <Seal ai size={20} />
                          <AnswerBody
                            t={t}
                            className="x-text"
                            text={a.content}
                            citations={a.citations}
                          />
                        </div>
                      ))}
                      {src.length ? (
                        <p className="x-sources">
                          {t('ask.sources')}
                          {src.map((ci) => (
                            <span className="x-src" key={ci.n}>
                              <Cite
                                n={ci.n}
                                gone={!ci.available}
                                label={t(ci.available ? 'ask.citation' : 'ask.citationGone', {
                                  n: ci.n,
                                })}
                              />
                              {ci.available ? ci.title : t('ask.sourceGone')}
                            </span>
                          ))}
                        </p>
                      ) : null}
                    </div>
                    {attachedNote ? (
                      <p className="xchg-note">
                        <b>{attachedNote}</b>
                        {t(b.decision === null ? 'shareThread.decideNote' : 'shareThread.quoted')}
                      </p>
                    ) : null}
                  </>
                )}
              </section>
            )
          })}
        </div>
      </SheetMain>
      <SheetSide kind="space">
        <SideSection label={t('share.target')}>
          <div className="picker picker--static">
            {p.space ? <Seal size={28} hue={p.space.hue} char={sealChar(p.space.name)} /> : null}
            <span className="picker-text">
              <span className="picker-name">{p.space?.name}</span>
              <Byline
                parts={[
                  t('shareThread.asNew'),
                  t('sheet.membersOnly', { count: p.space?.memberCount ?? 0 }),
                ]}
              />
            </span>
          </div>
        </SideSection>
        <SideSection label={t('share.readers')}>
          <ul className={readers && readers.length > 4 ? 'whos whos--scroll' : 'whos'}>
            {readers?.map((r) => (
              <Who
                key={r.id}
                mark={
                  <Avatar name={r.name} avatarUrl={r.avatarUrl} size={20} me={r.me} decorative />
                }
                name={r.name}
                note={t(
                  r.me ? 'sheet.you' : r.role === 'owner' ? 'members.owner' : 'members.member',
                )}
              />
            ))}
          </ul>
          {p.audience.companies.length ? (
            <ul className="whos">
              <Who
                mark={
                  <span className="who-glyph">
                    <Icon name="exportOut" />
                  </span>
                }
                name={p.audience.companies.join('・')}
                note={t('shareThread.whenAsked')}
              />
            </ul>
          ) : null}
        </SideSection>
        <SideSection label={t('shareThread.notShared')}>
          <ul className="after">
            <li>{t('shareThread.notShared.1')}</li>
            <li>{t('shareThread.notShared.2')}</li>
          </ul>
        </SideSection>
        <SideSection label={t('shareThread.after')}>
          <ul className="after">
            <li>{t('shareThread.after.1')}</li>
            <li>{t('shareThread.after.2')}</li>
            <li>{t('shareThread.after.3')}</li>
          </ul>
        </SideSection>
        <SheetFoot note={foot}>
          <Button disabled={sending} onClick={() => api.emit({ type: 'cancel' })}>
            {t('shareThread.cancel')}
          </Button>
          <Button
            variant="space"
            icon="cross"
            keys={ready ? ['cmd', 'return'] : undefined}
            disabled={!ready}
            data-autofocus={ready ? true : undefined}
            data-testid="share-thread-confirm"
            onClick={() => api.emit({ type: 'confirm' })}
          >
            {sending ? t('shareThread.sending') : t('shareThread.confirm')}
          </Button>
        </SheetFoot>
      </SheetSide>
    </Sheet>
  )
}
