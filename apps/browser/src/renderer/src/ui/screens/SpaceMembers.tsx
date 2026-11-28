import type { Invite, SpaceMember } from '@tiger/shared'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocale, useT } from '../../app/context'
import { useNow } from '../../app/useNow'
import { isEmail, memberAction, useMemberActions } from '../../features/members'
import { type MembersView, useMembers } from '../../features/spaces'
import { formatDate, formatWhen } from '../../lib/format'
import { Avatar } from '../components/Avatar'
import { Button, Tag } from '../components/Button'
import { Byline } from '../components/Byline'
import { FieldLabel, Input } from '../components/Field'
import { Icon } from '../icons/Icon'

/**
 * Space home, メンバー (16b, DESIGN.md 11.7 and 10.7): the people table with roles and join dates,
 * 招待中 with what each invite allows (owners only), and what an owner and a member can do. Row
 * actions: an owner removes others; everyone may leave from their own row.
 */
export function MembersMain({ tabs }: { tabs: ReactNode }) {
  const t = useT()
  const m = useMembers()
  const actions = useMemberActions()
  return (
    <>
      <div className="home-bar">{tabs}</div>
      <div className="home-scroll" data-testid="members">
        <table className="book book--people">
          <thead>
            <tr>
              <th>{t('home.members')}</th>
              <th>{t('members.role')}</th>
              <th>{t('members.joined')}</th>
              <th>
                <span className="sr-only">{t('members.actionsHead')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {m.members.map((x) => (
              <MemberRow
                key={x.user.id}
                member={x}
                me={x.user.id === m.meId}
                action={memberAction(x, m.meId, m.isOwner)}
                onAct={() => void actions.remove(x)}
              />
            ))}
          </tbody>
        </table>
        {m.isOwner && m.pendingInvites.length ? <PendingInvites m={m} /> : null}
        <Roles />
      </div>
    </>
  )
}

function MemberRow({
  member,
  me,
  action,
  onAct,
}: {
  member: SpaceMember
  me: boolean
  action: 'leave' | 'remove' | null
  onAct(): void
}) {
  const t = useT()
  const label = action === 'leave' ? t('members.leave') : t('members.remove')
  return (
    <tr data-testid="member-row">
      <td>
        <div className="book-cell">
          <Avatar
            name={member.user.name}
            avatarUrl={member.user.avatarUrl}
            size={28}
            me={me}
            decorative
          />
          <div className="book-title">
            <span>
              {member.user.name}
              {me ? <Tag>{t('members.you')}</Tag> : null}
            </span>
            <span className="byline mono">{member.user.email}</span>
          </div>
        </div>
      </td>
      <td>{t(member.role === 'owner' ? 'members.owner' : 'members.member')}</td>
      <td className="num">{formatDate(member.joinedAt)}</td>
      <td className="book-act">
        {action ? (
          <span className="row-act">
            <span className="ibtn ibtn--paper row-act-more" aria-hidden="true">
              <Icon name="more" />
            </span>
            <Button
              size="sm"
              className="row-act-btn"
              aria-label={`${label}（${member.user.name}）`}
              data-testid={action === 'leave' ? 'member-leave' : 'member-remove'}
              onClick={onAct}
            >
              {label}
            </Button>
          </span>
        ) : null}
      </td>
    </tr>
  )
}

function PendingInvites({ m }: { m: MembersView }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  return (
    <>
      <h2 className="home-h2">
        {t('invites.pending')}
        <span>{m.pendingInvites.length}</span>
      </h2>
      <table className="book book--people">
        <thead>
          <tr>
            <th>{t('invites.to')}</th>
            <th>{t('invites.by')}</th>
            <th>{t('invites.until')}</th>
            <th>
              <span className="sr-only">{t('members.actionsHead')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {m.pendingInvites.map((inv: Invite) => (
            <tr key={inv.id} data-testid="invite-row">
              <td>
                <div className="book-cell">
                  <span className="book-ico">
                    <Icon name={inv.email ? 'mail' : 'link'} />
                  </span>
                  <div className="book-title">
                    <span className={inv.email ? 'mono' : undefined}>
                      {inv.email ?? t('invites.noAddress')}
                    </span>
                    <Byline
                      parts={
                        inv.email
                          ? [t('invites.emailOnly')]
                          : [
                              t('invites.createdAt', {
                                date: formatWhen(inv.createdAt, now, locale),
                              }),
                              t('invites.once'),
                            ]
                      }
                    />
                  </div>
                </div>
              </td>
              <td>{inv.createdBy.name}</td>
              <td className="num">{t('invites.expires', { date: formatDate(inv.expiresAt) })}</td>
              <td className="book-act">
                <Button
                  size="sm"
                  data-testid="invite-revoke"
                  onClick={() => void m.revokeInvite(inv.id)}
                >
                  {t('invites.revoke')}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function Roles() {
  const t = useT()
  const list = (prefix: 'roles.owner' | 'roles.member') => (
    <ul className="after">
      {[1, 2, 3, 4].map((n) => (
        <li key={n}>{t(`${prefix}.${n}` as 'roles.owner.1')}</li>
      ))}
    </ul>
  )
  return (
    <div className="roles">
      <section>
        <h3 className="field-label">{t('roles.ownerCan')}</h3>
        {list('roles.owner')}
      </section>
      <section>
        <h3 className="field-label">{t('roles.memberCan')}</h3>
        {list('roles.member')}
      </section>
    </div>
  )
}

/**
 * The invite column (10.7): for owners, the e-mail field, 招待リンクをつくる and the link box that
 * shows a new link once; for members, who can invite. Both say what someone who joins can and
 * cannot read. The Space side of a sheet: entered across the Space's line.
 */
export function MembersSide() {
  const t = useT()
  const m = useMembers()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [tried, setTried] = useState(false)
  // The link is shown once: only a link made while this page is open (leaving drops the box).
  const initialInvite = useRef(m.lastInvite?.invite.id ?? null)
  const made =
    m.lastInvite && m.lastInvite.invite.id !== initialInvite.current ? m.lastInvite : null
  const linkRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (!made || !linkRef.current) return
    const range = document.createRange()
    range.selectNodeContents(linkRef.current)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }, [made])
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])
  const create = async () => {
    const v = email.trim()
    if (v && !isEmail(v)) return setEmailError(true)
    setEmailError(false)
    setTried(true)
    const created = await m.createInvite(v || undefined)
    if (created) setEmail('')
  }
  const space = m.spaceId
  const readCount = m.itemCount
  return (
    <aside className="home-side sheet-side sheet-side--space" aria-label={t('invites.heading')}>
      {m.isOwner ? (
        <>
          <section className="side-sec">
            <FieldLabel htmlFor="invite-email">{t('invites.heading')}</FieldLabel>
            <form
              className="invite-form"
              onSubmit={(e) => {
                e.preventDefault()
                void create()
              }}
            >
              <Input
                id="invite-email"
                size="sm"
                type="email"
                value={email}
                autoComplete="off"
                placeholder={t('invites.email')}
                aria-label={t('invites.email')}
                data-testid="invite-email"
                error={emailError ? t('invites.emailInvalid') : undefined}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setEmailError(false)
                }}
              />
              <p className="side-note">{t('invites.emailNote')}</p>
              <Button
                type="submit"
                variant="space"
                icon="link"
                className="side-go"
                disabled={!space || m.busy}
                data-testid="invite-create"
              >
                {t('invites.create')}
              </Button>
            </form>
            {tried && m.mutationError ? (
              <p className="side-note side-note--error" role="alert">
                <Icon name="warn" size={14} />
                {t(m.mutationError.key, m.mutationError.vars)}
              </p>
            ) : null}
          </section>
          {made ? (
            <section className="side-sec" data-testid="invite-made">
              <span className="field-label">{t('invites.justMade')}</span>
              <div className="linkbox">
                <p className="side-url" ref={linkRef} data-testid="invite-url">
                  {made.url}
                </p>
                <Button
                  size="sm"
                  icon={copied ? 'check' : 'copy'}
                  data-testid="invite-copy"
                  onClick={() => void m.copyInviteLink().then((ok) => ok && setCopied(true))}
                >
                  {copied ? t('export.copied') : t('invites.copyLink')}
                </Button>
              </div>
              <p className="side-note">
                {t('invites.linkOnce', { date: formatDate(made.invite.expiresAt) })}
              </p>
            </section>
          ) : null}
        </>
      ) : (
        <section className="side-sec">
          <span className="field-label">{t('invites.heading')}</span>
          <p className="side-note">{t('invites.ownersOnly')}</p>
        </section>
      )}
      <section className="side-sec">
        <span className="field-label">{t('invites.canRead')}</span>
        <ul className="after">
          <li>{t('invites.canRead.1', { count: readCount })}</li>
          <li>{t('invites.canRead.2')}</li>
          <li>{t('invites.canRead.3')}</li>
        </ul>
      </section>
      <section className="side-sec">
        <span className="field-label">{t('invites.cannotRead')}</span>
        <ul className="after">
          <li>{t('invites.cannotRead.1')}</li>
          <li>{t('invites.cannotRead.2')}</li>
        </ul>
      </section>
    </aside>
  )
}
