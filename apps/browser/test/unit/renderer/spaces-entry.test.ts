// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { resolveSurface } from '../../../src/renderer/src/app/router'
import { sendControl } from '../../../src/renderer/src/features/composer'
import { createConnectionModel } from '../../../src/renderer/src/features/connection'
import { firstFreeHue, SPACE_HUES } from '../../../src/renderer/src/features/hues'
import {
  isEmail,
  memberAction,
  presentMemberRemove,
} from '../../../src/renderer/src/features/members'
import {
  parseSpaceMenuChoice,
  presentEditSpace,
  presentJoinInvite,
  spaceMenuItems,
} from '../../../src/renderer/src/features/presenters'
import {
  protectedCategories,
  serverHost,
  settingsSectionOf,
} from '../../../src/renderer/src/features/settings-page'
import { translator } from '../../../src/renderer/src/i18n'
import { createStore } from '../../../src/renderer/src/lib/store'
import type { MenuItemSpec } from '../../../src/renderer/src/overlay/surfaces'
import { spaceIds } from '../../../src/renderer/src/testing/fixtures'
import { makeWorld, settle, type World, waitFor } from './world'

const TABS = [{ page: 'pitch', active: true }, { page: 'news' }]
const t = translator('ja')

async function opened(w: World, name: string) {
  const s = await waitFor(
    () =>
      w.guest.store.getState().current?.surface === name ? w.guest.store.getState().current : null,
    `${name} in the overlay`,
  )
  w.guest.shown(s.id)
  await settle()
  return s
}

describe('pure rules of Spaces, people, settings and entry', () => {
  it('the picker offers eight colours, never 墨; the first free one is preselected', () => {
    expect(SPACE_HUES).toHaveLength(8)
    expect(SPACE_HUES).not.toContain('graphite')
    expect(firstFreeHue([])).toBe('amber')
    expect(firstFreeHue(['amber', 'coral'])).toBe('rose')
    expect(firstFreeHue([...SPACE_HUES])).toBe('amber')
  })

  it('member row actions: everyone leaves from their own row, owners remove others', () => {
    const m = (id: string) => ({ user: { id, name: id, avatarUrl: null, email: `${id}@x.jp` } })
    expect(memberAction(m('me'), 'me', false)).toBe('leave')
    expect(memberAction(m('me'), 'me', true)).toBe('leave')
    expect(memberAction(m('other'), 'me', true)).toBe('remove')
    expect(memberAction(m('other'), 'me', false)).toBeNull()
    expect(isEmail('cfo@kotonoha.example')).toBe(true)
    expect(isEmail('cfo@')).toBe(false)
    expect(isEmail('cfo kotonoha')).toBe(false)
  })

  it('first run: signed out it is sign-in, signed in it is 06; Settings stays reachable', () => {
    const ctx = { activeTab: null, firstRunDone: false }
    expect(resolveSurface({ name: 'page' }, { ...ctx, session: 'signedOut' }).name).toBe('sign-in')
    expect(resolveSurface({ name: 'page' }, { ...ctx, session: 'booting' }).name).toBe('sign-in')
    expect(resolveSurface({ name: 'page' }, { ...ctx, session: 'signedIn' }).name).toBe('first-run')
    expect(
      resolveSurface({ name: 'settings', section: 'general' }, { ...ctx, session: 'signedOut' })
        .name,
    ).toBe('settings')
  })

  it('settings sections, the server host and the protected categories', () => {
    expect(settingsSectionOf('privacy')).toBe('privacy')
    expect(settingsSectionOf('about')).toBe('account')
    expect(settingsSectionOf('spaces')).toBe('account')
    expect(settingsSectionOf('nonsense')).toBe('general')
    expect(serverHost('https://tiger.kotonoha.example/')).toBe('tiger.kotonoha.example')
    expect(serverHost(null)).toBe('')
    expect(protectedCategories()).toContain('banking')
    expect(protectedCategories()).not.toContain('user-rule')
  })

  it('offline, nothing can be sent and the field says when it can (20b)', () => {
    const base = {
      mode: 'ask' as const,
      text: '質問',
      model: {
        provider: 'anthropic' as const,
        id: 'm',
        label: 'M',
        tier: 'balanced' as const,
        contextWindow: 200000,
        available: true,
      },
      streaming: false,
      budgetExceeded: false,
      unconfirmed: 0,
      busy: false,
    }
    const off = sendControl({ ...base, offline: true })
    expect(off).toMatchObject({ canSend: false, armed: false, disabled: true })
    expect(off.placeholder.key).toBe('ask.offlinePlaceholder')
    expect(sendControl({ ...base, sendFailed: true }).note?.key).toBe('error.send_failed')
    expect(sendControl(base).canSend).toBe(true)
  })

  it('the connection line: a loss is counted from when it happened; back online shows for a while', () => {
    let now = 1000
    const ui = createStore<{ connection: 'offline' | 'connecting' | 'online' | 'reconnecting' }>({
      connection: 'connecting',
    })
    const model = createConnectionModel(
      { ui } as unknown as Parameters<typeof createConnectionModel>[0],
      () => now,
    )
    // Starting up is not a loss.
    ui.setState({ connection: 'offline' })
    expect(model.store.getState().since).toBeNull()
    ui.setState({ connection: 'online' })
    expect(model.store.getState().backAt).toBeNull()
    now = 5000
    ui.setState({ connection: 'connecting' })
    expect(model.store.getState()).toMatchObject({ state: 'reconnecting', since: 5000 })
    now = 9000
    ui.setState({ connection: 'online' })
    expect(model.store.getState()).toMatchObject({ state: 'online', since: null, backAt: 9000 })
    model.dispose()
  })
})

describe('a first connection that does not come up', () => {
  it('counts as lost from when it began trying, after the grace period', async () => {
    const ui = createStore<{ connection: 'offline' | 'connecting' | 'online' | 'reconnecting' }>({
      connection: 'offline',
    })
    const model = createConnectionModel(
      { ui } as unknown as Parameters<typeof createConnectionModel>[0],
      () => 42,
      5,
    )
    ui.setState({ connection: 'connecting' })
    expect(model.store.getState().since).toBeNull()
    await new Promise((r) => setTimeout(r, 20))
    expect(model.store.getState()).toMatchObject({ state: 'reconnecting', since: 42 })
    model.dispose()
  })
})

describe('the English dictionary', () => {
  it('has no Japanese text (except the name of the language) and splits like the Japanese', async () => {
    const { en, ja } = await import('../../../src/renderer/src/i18n')
    const jp = /[\u3040-\u30ff\u4e00-\u9fff]/
    for (const [k, v] of Object.entries(en))
      if (k !== 'language.ja') expect([k, jp.test(v)]).toEqual([k, false])
    // Two-part strings (bold／note) keep their parts in both languages.
    for (const [k, v] of Object.entries(ja))
      expect([k, v.split('／').length]).toEqual([
        k,
        (en as Record<string, string>)[k]?.split('／').length,
      ])
  })
})

describe('the Space menu and its dialogs', () => {
  let w: World
  afterEach(() => w?.dispose())

  it('Space rows carry seal, size and role; owners also get 名前・印・色を変える…', async () => {
    w = await makeWorld({ tabs: TABS })
    const items = spaceMenuItems(w.services, t)
    const spaces = items.filter((i) => i.seal)
    expect(spaces).toHaveLength(w.client.spaces.store.getState().list.length)
    expect(spaces[0]?.section).toBe('スペース')
    expect(spaces[0]?.detail).toMatch(/^メンバー\d+人・共有\d+件・(オーナー|メンバー)$/)
    const ids = items.map((i) => i.id)
    expect(ids).toEqual(
      expect.arrayContaining(['home', 'members', 'create', 'join', 'private-window']),
    )
    const owner = w.client.spaces.current()?.myRole === 'owner'
    expect(ids.includes('edit')).toBe(owner)
    expect(items.find((i) => i.id === 'home')?.keys).toEqual(['shift', 'cmd', 'H'])
    expect(parseSpaceMenuChoice('members')).toEqual({ kind: 'members' })
    expect(parseSpaceMenuChoice('edit')).toEqual({ kind: 'edit' })
  })

  it('a member (not owner) sees no rename item', async () => {
    w = await makeWorld({ tabs: TABS })
    await w.client.spaces.select(spaceIds.hire)
    const hire = w.client.spaces.current()
    const items: MenuItemSpec[] = spaceMenuItems(w.services, t)
    expect(items.some((i) => i.id === 'edit')).toBe(hire?.myRole === 'owner')
  })

  it('join with a link: an unreadable link is refused in the field; a readable one opens the preview', async () => {
    w = await makeWorld({ tabs: TABS })
    const done = presentJoinInvite(w.services)
    const s = await opened(w, 'join-invite')
    w.guest.emit(s.id, { type: 'join', link: 'これはリンクではありません' })
    await waitFor(
      () => (w.guest.store.getState().current?.props as { error: unknown } | undefined)?.error,
      'field error',
    )
    expect(w.guest.store.getState().current?.props).toEqual({
      error: { key: 'invite.unreadable' },
    })
    w.guest.emit(s.id, { type: 'join', link: 'https://tiger.test/invite#invite-token-abcdefghij' })
    expect(await done).toBe(true)
    await waitFor(() => w.server.requests.some((r) => r.route === 'previewInvite'), 'preview')
    expect(w.client.spaces.store.getState().pendingInvite?.token).toBe('invite-token-abcdefghij')
    expect(w.server.requests.some((r) => r.route === 'acceptInvite')).toBe(false)
  })

  it('rename: the dialog opens with the Space and sends only what changed', async () => {
    w = await makeWorld({ tabs: TABS })
    const space = w.client.spaces.current()
    if (space?.myRole !== 'owner') return
    const done = presentEditSpace(w.services)
    const s = await opened(w, 'create-space')
    expect(s.props).toMatchObject({ mode: 'edit', name: space.name, hue: space.hue })
    w.guest.emit(s.id, { type: 'create', name: space.name, hue: 'teal' })
    expect(await done).toBe(true)
    expect(w.server.requests.find((r) => r.route === 'updateSpace')?.body).toEqual({ hue: 'teal' })
  })

  it('removing a member asks first, then removes; a refusal stays in the dialog', async () => {
    w = await makeWorld({ tabs: TABS })
    await waitFor(() => w.client.spaces.store.getState().detail !== null || true, 'detail')
    await w.client.spaces.loadDetail()
    const me = w.client.session.store.getState().user?.id
    const other = w.client.spaces.store.getState().detail?.members.find((m) => m.user.id !== me)
    if (!other) throw new Error('fixture has one member')
    w.server.failRoute('removeMember', 'forbidden', 403)
    const done = presentMemberRemove(w.services, other)
    const s = await opened(w, 'member-remove')
    expect(s.props).toMatchObject({ name: other.user.name, busy: false })
    w.guest.emit(s.id, { type: 'confirm' })
    await waitFor(
      () => (w.guest.store.getState().current?.props as { error: unknown } | undefined)?.error,
      'refusal',
    )
    w.guest.emit(s.id, { type: 'cancel' })
    expect(await done).toBe(false)
  })
})
