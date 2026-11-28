import { PROVIDER_COMPANY } from '@tiger/client'
import type { AuditAction, AuditEvent } from '@tiger/shared'
import { Fragment, useEffect, useRef } from 'react'
import { useLocale, useT } from '../../app/context'
import { useNow } from '../../app/useNow'
import { useSpaceComposer } from '../../features/composer'
import { useModels } from '../../features/models'
import {
  type HomeView,
  type LedgerRow,
  type SpaceHomeView,
  type ThreadEvent,
  threadEvents,
  useSpaceHome,
} from '../../features/space-home'
import { type MessageView, useSpaceThread } from '../../features/threads'
import { formatDay, formatTime, formatWhen, hostOf } from '../../lib/format'
import { Avatar } from '../components/Avatar'
import { Button, IconButton, Tag } from '../components/Button'
import { Byline } from '../components/Byline'
import { Seal, sealChar } from '../components/Seal'
import { Icon, type IconName } from '../icons/Icon'
import { Composer } from '../panel/Composer'
import { AiMessage, PersonMessage } from '../panel/Messages'
import { sourceIcon, sourceLabelKey } from '../source'

/**
 * Space home (DESIGN.md 9 item 1, 10.7; shots 04, 16d, and the members view of 16b in its plain
 * form): the head with the seal and who can read what is here, the three view tabs, the view, and
 * the team thread beside it (or, for 記録, the month's AI usage).
 */
export function SpaceHome() {
  const home = useSpaceHome()
  if (!home.space) return null
  return (
    <div
      className={home.view === 'items' ? 'home' : 'home home--members'}
      data-testid="surface-space-home"
    >
      <section className="home-main">
        <HomeHead home={home} />
        {home.view === 'items' ? <Ledger home={home} /> : null}
        {home.view === 'activity' ? <Activity home={home} /> : null}
        {home.view === 'members' ? <People home={home} /> : null}
      </section>
      {home.view === 'activity' ? <UsageSide home={home} /> : <HomeThread home={home} />}
    </div>
  )
}

function HomeHead({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const space = home.space
  if (!space) return null
  return (
    <>
      <header className="home-head">
        <Seal size={40} hue={space.hue} char={sealChar(space.name)} />
        <div className="home-id">
          <h1>{space.name}</h1>
          {home.readers.length ? (
            <p className="home-sub">{t('home.readers', { names: home.readers.join('、') })}</p>
          ) : null}
        </div>
        <Button icon="invite" onClick={home.invite}>
          {t('home.invite')}
        </Button>
      </header>
    </>
  )
}

/** The three view tabs in the 44 px bar (10.7). */
function ViewTabs({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const tabs: { view: HomeView; label: string; count?: number }[] = [
    { view: 'items', label: t('home.ledger'), count: home.counts.all },
    { view: 'members', label: t('home.members'), count: home.space?.memberCount },
    { view: 'activity', label: t('home.activity') },
  ]
  const ref = useRef<HTMLDivElement>(null)
  // Left and Right move between the tabs (the tablist pattern).
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const i = tabs.findIndex((x) => x.view === home.view)
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
    if (!next) return
    e.preventDefault()
    home.setView(next.view)
    requestAnimationFrame(() =>
      ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus(),
    )
  }
  return (
    <div
      className="viewtabs"
      role="tablist"
      aria-label={t('home.viewLabel')}
      ref={ref}
      onKeyDown={onKeyDown}
    >
      {tabs.map((x) => (
        <button
          key={x.view}
          type="button"
          role="tab"
          aria-selected={x.view === home.view}
          tabIndex={x.view === home.view ? 0 : -1}
          className={x.view === home.view ? 'viewtab is-on' : 'viewtab'}
          onClick={() => home.setView(x.view)}
        >
          {x.label}
          {x.count !== undefined ? <span>{x.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** 台帳 (04): every item the Space holds, and the tombstones of what was unshared. */
function Ledger({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const filters = [
    { id: 'all' as const, label: t('home.filter.all'), n: home.counts.all },
    { id: 'mine' as const, label: t('home.filter.mine'), n: home.counts.mine },
    { id: 'gone' as const, label: t('home.filter.gone'), n: home.counts.gone },
  ]
  return (
    <>
      <div className="home-bar">
        <ViewTabs home={home} />
        <span className="bar-rule" />
        <div className="seg" role="toolbar" aria-label={t('home.filter.label')}>
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={home.filter === f.id}
              className={home.filter === f.id ? 'seg-item is-on' : 'seg-item'}
              onClick={() => home.setFilter(f.id)}
            >
              {f.label}
              <span>{f.n}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <Icon name="search" size={14} />
          <input
            type="search"
            value={home.query}
            placeholder={t('home.search')}
            aria-label={t('home.search')}
            onChange={(e) => home.setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="home-scroll">
        <table className="book">
          <thead>
            <tr>
              <th>{t('home.col.title')}</th>
              <th>{t('home.col.by')}</th>
              <th>{t('home.col.at')}</th>
              <th>{t('home.col.version')}</th>
              <th>
                <span className="sr-only">{t('home.col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {home.rows.map((r) => (
              <BookRow key={r.kind === 'item' ? r.item.id : `gone-${r.id}`} row={r} home={home} />
            ))}
          </tbody>
        </table>
        {!home.rows.length && !home.loading ? (
          <p className="home-empty">{t('home.noMatch')}</p>
        ) : null}
      </div>
    </>
  )
}

function BookRow({ row, home }: { row: LedgerRow; home: SpaceHomeView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  if (row.kind === 'gone')
    return (
      <tr className="is-gone">
        <td>
          <div className="book-cell">
            <span className="book-ico">
              <Icon name="doc" />
            </span>
            <div className="book-title">
              <span>{row.title}</span>
              <Byline
                parts={[
                  t('home.tombstone', { when: formatWhen(row.at, now, locale), name: row.by }),
                ]}
              />
            </div>
          </div>
        </td>
        <td>{row.sharedBy ?? row.by}</td>
        <td className="num">{row.sharedAt ? formatWhen(row.sharedAt, now, locale) : ''}</td>
        <td>{t('home.goneVersion')}</td>
        <td className="book-act">
          <span className="book-gone">{t('item.goneNote')}</span>
        </td>
      </tr>
    )
  const it = row.item
  const anchor = `book-row-${it.id}`
  return (
    <tr>
      <td>
        <div className="book-cell">
          <span className="book-ico">
            <Icon name={sourceIcon(it.sourceType)} />
          </span>
          <button type="button" className="book-title" onClick={() => home.openItem(it.id)}>
            <span>{it.title}</span>
            <Byline parts={[t(sourceLabelKey(it.sourceType)), hostOf(it.url)]} />
          </button>
        </div>
      </td>
      <td>{it.sharedBy.name}</td>
      <td className="num">{formatWhen(it.updatedAt, now, locale)}</td>
      <td>{t('byline.version', { version: it.currentVersion.number })}</td>
      <td className="book-act" data-overlay-anchor={anchor}>
        {row.canUnshare ? (
          <Button size="sm" className="book-unshare" onClick={() => home.unshare(it.id)}>
            {t('sharedMenu.unshare')}
          </Button>
        ) : null}
        <IconButton
          icon="more"
          paper
          className="book-more"
          label={t('home.rowActions', { title: it.title })}
          onClick={() => home.rowMenu(row, anchor)}
        />
      </td>
    </tr>
  )
}

const AUDIT_ICON: Record<AuditAction, IconName> = {
  'space.created': 'plus',
  'member.invited': 'invite',
  'member.joined': 'person',
  'member.removed': 'leave',
  'item.shared': 'cross',
  'item.reshared': 'cross',
  'item.unshared': 'uncross',
  'thread.shared': 'thread',
  'export.google_doc': 'exportOut',
}

/** 記録 (16d): the audit log in words, newest first. Read-only; a row whose target exists opens it. */
function Activity({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const opens = (e: AuditEvent) =>
    e.action !== 'item.unshared' && (e.target.type === 'item' || e.target.type === 'thread')
  return (
    <>
      <div className="home-bar">
        <ViewTabs home={home} />
        <span className="bar-rule" />
        <span className="bar-note">{t('activity.note')}</span>
      </div>
      <div className="home-scroll">
        <table className="book book--log">
          <thead>
            <tr>
              <th>{t('activity.when')}</th>
              <th>{t('activity.who')}</th>
              <th>{t('activity.what')}</th>
            </tr>
          </thead>
          <tbody>
            {home.audit.map((e) => {
              const what = t(`audit.${e.action}`)
              const target = e.target.type === 'member' ? null : e.target.title
              const body = (
                <div className="book-cell">
                  <span className="book-ico">
                    <Icon name={AUDIT_ICON[e.action]} />
                  </span>
                  <div className="book-title">
                    <span>{what}</span>
                    {target ? <Byline parts={[target]} /> : null}
                  </div>
                </div>
              )
              return (
                <tr key={e.id}>
                  <td className="num">{formatWhen(e.at, now, locale)}</td>
                  <td>{e.actor.name}</td>
                  <td>
                    {opens(e) ? (
                      <button type="button" className="book-link" onClick={() => home.openEvent(e)}>
                        {body}
                      </button>
                    ) : (
                      body
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!home.audit.length ? <p className="home-empty">{t('activity.empty')}</p> : null}
      </div>
    </>
  )
}

/** The side column of 記録: the month's AI usage as the meter of 5.4, and what the record keeps. */
function UsageSide({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const u = home.usage
  const used = u ? u.inputTokens + u.outputTokens : 0
  const ratio = u?.budgetTokens ? Math.min(1, used / u.budgetTokens) : null
  const month = u ? new Date(u.periodStart).getMonth() + 1 : new Date().getMonth() + 1
  const n = (x: number) => x.toLocaleString('en-US')
  return (
    <aside className="home-side sheet-side" aria-label={t('activity.usageTitle', { month })}>
      <section className="side-sec">
        <span className="field-label">{t('activity.usageTitle', { month })}</span>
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
          <span>{t('activity.used')}</span>
          <span>
            {u?.budgetTokens
              ? t('activity.tokens', { used: n(used), budget: n(u.budgetTokens) })
              : t('activity.unlimited')}
          </span>
        </div>
        {u ? (
          <div className="halt-row">
            <span>{t('activity.splitLabel')}</span>
            <span>
              {t('activity.split', { input: n(u.inputTokens), output: n(u.outputTokens) })}
            </span>
          </div>
        ) : null}
        <p className="side-note">{t('activity.limitNote')}</p>
      </section>
      <section className="side-sec">
        <span className="field-label">{t('activity.kept')}</span>
        <ul className="after">
          <li>{t('activity.kept.1')}</li>
          <li>{t('activity.kept.2')}</li>
          <li>{t('activity.kept.3')}</li>
        </ul>
      </section>
    </aside>
  )
}

/** メンバー in its plain form: who is in the Space and their role. */
function People({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  return (
    <>
      <div className="home-bar">
        <ViewTabs home={home} />
      </div>
      <div className="home-scroll">
        <table className="book book--people">
          <thead>
            <tr>
              <th>{t('home.members')}</th>
              <th>{t('members.role')}</th>
              <th>{t('members.joined')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {home.members.map((m) => (
              <tr key={m.user.id}>
                <td>
                  <div className="book-cell">
                    <Avatar
                      name={m.user.name}
                      avatarUrl={m.user.avatarUrl}
                      size={28}
                      me={m.user.id === home.meId}
                      decorative
                    />
                    <div className="book-title">
                      <span>
                        {m.user.name}
                        {m.user.id === home.meId ? <Tag>{t('sheet.you')}</Tag> : null}
                      </span>
                      <span className="mono">{m.user.email}</span>
                    </div>
                  </div>
                </td>
                <td>{t(m.role === 'owner' ? 'members.owner' : 'members.member')}</td>
                <td className="num">{formatWhen(m.joinedAt, now, locale)}</td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** One message of the team thread: a person in Gothic, or @Tiger's answer naming who asked. */
function Message({
  m,
  next,
  label,
  onCite,
}: {
  m: MessageView
  next: MessageView | undefined
  label(m: MessageView): string | null
  onCite(c: import('@tiger/shared').Citation): void
}) {
  if (m.message.role === 'assistant')
    return <AiMessage m={m} modelLabel={label(m)} asker={m.message.author.name} onCite={onCite} />
  const provider = next?.message.role === 'assistant' ? next.message.model?.provider : undefined
  return <PersonMessage m={m} me={m.mine} company={provider ? PROVIDER_COMPANY[provider] : null} />
}

/** The team thread (04): everyone's messages and @Tiger's answers, its composer at the bottom. */
function HomeThread({ home }: { home: SpaceHomeView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const thread = useSpaceThread(home.thread?.id ?? null)
  const composer = useSpaceComposer(home.thread?.id ?? null)
  const models = useModels()
  const ref = useRef<HTMLDivElement>(null)
  const last = thread.messages[thread.messages.length - 1]
  const lastLen = last?.text.length ?? 0
  // biome-ignore lint/correctness/useExhaustiveDependencies: the last message's id and length move the end
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [last?.id, lastLen])
  const label = (m: MessageView) =>
    m.message.model
      ? (models.groups
          .flatMap((g) => g.options)
          .find(
            (o) =>
              o.model.provider === m.message.model?.provider && o.model.id === m.message.model?.id,
          )?.model.label ?? m.message.model.id)
      : null
  const events = threadEvents(thread.messages, home.audit, home.items)
  const entries: (
    | { kind: 'msg'; key: string; at: string; m: MessageView; next: MessageView | undefined }
    | { kind: 'event'; key: string; at: string; event: ThreadEvent }
  )[] = [
    ...thread.messages.map((m, i) => ({
      kind: 'msg' as const,
      key: m.id,
      at: m.message.createdAt,
      m,
      next: thread.messages[i + 1],
    })),
    ...events.map((e) => ({ kind: 'event' as const, key: e.id, at: e.at, event: e })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  let day = ''
  return (
    <aside className="home-thread" aria-label={t('home.thread')}>
      <header className="panel-head">
        <span className="panel-title">{t('home.thread')}</span>
        <span className="thread-title">{home.thread?.title || t('thread.untitled')}</span>
        <span data-overlay-anchor="home-threads">
          <IconButton
            icon="thread"
            paper
            label={t('home.threadList')}
            aria-haspopup="menu"
            onClick={() => home.openThreadList('home-threads')}
          />
        </span>
      </header>
      <div className="thread thread--end" ref={ref} role="log" aria-label={t('ask.messages')}>
        {!home.thread ? <p className="thread-empty">{t('home.noThread')}</p> : null}
        {entries.map((entry) => {
          const d = formatDay(entry.at, now, locale)
          const sep = d !== day ? d : null
          day = d
          return (
            <Fragment key={entry.key}>
              {sep ? (
                <div className="day">
                  <span>{sep}</span>
                </div>
              ) : null}
              {entry.kind === 'event' ? (
                <div className="event">
                  <Icon name="cross" size={14} />
                  <span>
                    {entry.event.reshared && entry.event.version
                      ? t('home.event.version', {
                          name: entry.event.name,
                          title: entry.event.title,
                          version: entry.event.version,
                        })
                      : t(entry.event.reshared ? 'home.event.reshared' : 'home.event.shared', {
                          name: entry.event.name,
                          title: entry.event.title,
                        })}
                  </span>
                  <time dateTime={entry.at}>{formatTime(entry.at)}</time>
                </div>
              ) : (
                <Message m={entry.m} next={entry.next} label={label} onCite={thread.openCitation} />
              )}
            </Fragment>
          )
        })}
      </div>
      <p className="thread-note">
        <Seal ai size={16} />
        <span>{t('home.threadNote', { count: home.counts.all })}</span>
      </p>
      <Composer
        label={t('home.thread')}
        value={composer.text}
        onChange={composer.setText}
        placeholder={t(composer.control.placeholder.key, composer.control.placeholder.vars)}
        disabled={!home.thread}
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
          thread.mutationError
            ? t(thread.mutationError.key, thread.mutationError.vars)
            : composer.control.note
              ? t(composer.control.note.key, composer.control.note.vars)
              : null
        }
      />
    </aside>
  )
}
