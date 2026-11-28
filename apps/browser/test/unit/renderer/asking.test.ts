// @vitest-environment jsdom
import type { AuditEvent, Item, Message, ModelInfo } from '@tiger/shared'
import { afterEach, describe, expect, it } from 'vitest'
import { questionOf } from '../../../src/renderer/src/features/answer-actions'
import { otherTabCount } from '../../../src/renderer/src/features/ask-ledger'
import {
  budgetUsedUp,
  mentionsTiger,
  sendControl,
  useAskComposer,
  useSpaceComposer,
} from '../../../src/renderer/src/features/composer'
import {
  filterRows,
  homeView,
  ledgerRows,
  readerNames,
  threadEvents,
} from '../../../src/renderer/src/features/space-home'
import type { MessageView } from '../../../src/renderer/src/features/threads'
import { formatDay } from '../../../src/renderer/src/lib/format'
import { exchangeCounts, exchangesOf } from '../../../src/renderer/src/ui/overlay/ShareThreadSheet'
import { parseAnswer, TRAILING_PUNCT } from '../../../src/renderer/src/ui/panel/answer-md'
import { haltAction } from '../../../src/renderer/src/ui/panel/Messages'
import { makeWorld, renderHook, settle, type World, waitFor } from './world'

const sonnet: ModelInfo = {
  provider: 'anthropic',
  id: 'claude-sonnet-5-5',
  label: 'Claude Sonnet 5.5',
  tier: 'balanced',
  contextWindow: 200_000,
  available: true,
}
const base = {
  mode: 'ask' as const,
  text: '一文を書いて',
  model: sonnet,
  streaming: false,
  budgetExceeded: false,
  unconfirmed: 0,
  busy: false,
}

describe('sendControl (DESIGN.md 5.4, 15.1 items 1 and 2)', () => {
  it('names the company in the ask panel', () => {
    const c = sendControl(base)
    expect(c.label).toEqual({ key: 'ask.sendTo', vars: { company: 'Anthropic' } })
    expect(c.toModel).toBe(true)
    expect(c.canSend).toBe(true)
  })
  it('a Space-thread message is posted, and names the company once it mentions @Tiger', () => {
    expect(sendControl({ ...base, mode: 'space', text: 'こんにちは' }).label).toEqual({
      key: 'ask.post',
    })
    const ask = sendControl({ ...base, mode: 'space', text: '@Tiger ピッチの食い違いは？' })
    expect(ask.label).toEqual({ key: 'ask.sendTo', vars: { company: 'Anthropic' } })
    expect(ask.toModel).toBe(true)
    expect(mentionsTiger('メール@tiger.example')).toBe(false)
  })
  it('refuses while an attachment waits for the new company, and says why', () => {
    const c = sendControl({ ...base, unconfirmed: 1 })
    expect(c.canSend).toBe(false)
    expect(c.armed).toBe(false)
    expect(c.note).toEqual({ key: 'ask.unconfirmedNote' })
  })
  it('the budget turns the ask panel off with its own placeholder', () => {
    const c = sendControl({ ...base, budgetExceeded: true })
    expect(c).toMatchObject({ canSend: false, disabled: true })
    expect(c.placeholder).toEqual({ key: 'ask.budgetPlaceholder' })
    // A Space thread can still post without @Tiger.
    expect(
      sendControl({ ...base, mode: 'space', text: 'メモ', budgetExceeded: true }).canSend,
    ).toBe(true)
  })
  it('streaming: nothing is sent, the placeholder says the text so far stays', () => {
    const c = sendControl({ ...base, streaming: true })
    expect(c.canSend).toBe(false)
    expect(c.placeholder).toEqual({ key: 'ask.streamingPlaceholder' })
  })
  it('an empty field is armed but cannot send; an unavailable model cannot send', () => {
    expect(sendControl({ ...base, text: ' ' })).toMatchObject({ canSend: false, armed: true })
    expect(sendControl({ ...base, model: { ...sonnet, available: false } }).canSend).toBe(false)
    expect(sendControl({ ...base, model: null }).label).toEqual({ key: 'ask.sendLocal' })
  })
})

const view = (id: string, role: Message['role'], text: string, failure?: string): MessageView =>
  ({
    id,
    threadId: 't',
    text,
    phase: failure ? 'failed' : 'complete',
    citations: [],
    failure: failure ? { code: failure, message: '' } : null,
    failureNotice: null,
    canStop: false,
    mine: true,
    message: { role, createdAt: '2026-11-26T05:28:00.000Z' },
  }) as unknown as MessageView

describe('answers', () => {
  it('the halt block offers what 15.2 item 11 says, for every code', () => {
    for (const c of ['ai_failed', 'ai_busy', 'ai_timeout', 'ai_interrupted', 'ai_unavailable'])
      expect(haltAction(c)).toBe('retry')
    for (const c of ['model_unavailable', 'ai_context_too_long'])
      expect(haltAction(c)).toBe('model')
    for (const c of ['ai_refused', 'budget_exceeded', 'ai_aborted'])
      expect(haltAction(c)).toBeNull()
  })
  it('budgetUsedUp reads the last answer; questionOf finds the question of an answer', () => {
    const list = [view('q', 'user', '質問'), view('a', 'assistant', '', 'budget_exceeded')]
    expect(budgetUsedUp(list)).toBe(true)
    expect(budgetUsedUp([...list, view('b', 'assistant', 'ok')])).toBe(false)
    expect(questionOf(list, 'a')?.id).toBe('q')
  })
  it('parses the design answer: a table with numeric columns, a list, citation markers', () => {
    const blocks = parseAnswer(
      '食い違いは2か所あります。\n\n| 項目 | ピッチ v3 |\n| --- | --- |\n| TAM | 4,800億円[1] |\n\n- TAMの差は定義の違いです[1]。\n- SAM 1,150億円[A1]は合いません。',
    )
    expect(blocks.map((b) => b.kind)).toEqual(['p', 'table', 'ul'])
    const table = blocks[1]
    expect(table?.kind === 'table' && table.numeric).toEqual([false, true])
    const list = blocks[2]
    expect(list?.kind === 'ul' && list.items[1]?.some((x) => x.kind === 'attach')).toBe(true)
  })
  it('keeps a particle and punctuation on the chip’s line', () => {
    expect(TRAILING_PUNCT.exec('は、レポート')?.[0]).toBe('は、')
    expect(TRAILING_PUNCT.exec('です。')?.[0]).toBe('です。')
    expect(TRAILING_PUNCT.exec('（請求代行')?.[0]).toBe('')
  })
  it('formats a day separator without a typed space next to Japanese', () => {
    const now = Date.parse('2026-11-26T03:14:00.000Z')
    expect(formatDay('2026-11-26T01:12:00.000Z', now, 'ja')).toBe('今日11月26日（木）')
    expect(formatDay('2026-11-25T01:12:00.000Z', now, 'ja')).toBe('11月25日（水）')
  })
})

describe('the ledger of what the AI reads', () => {
  it('counts ordinary tabs other than the active one', () => {
    const tabs = [
      { id: 'p', pinned: true },
      { id: 'a', pinned: false },
      { id: 'b', pinned: false },
      { id: 'c', pinned: false },
    ]
    expect(otherTabCount(tabs, 'a')).toBe(2)
  })
})

const item = (id: string, by: string, updatedAt: string, title = id): Item =>
  ({
    id,
    title,
    url: `https://example.com/${id}`,
    sharedBy: { id: by, name: by === 'me' ? '佐伯 遥' : '森 拓海', avatarUrl: null },
    updatedAt,
    currentVersion: { number: 2 },
  }) as unknown as Item
const audit = (
  id: string,
  action: AuditEvent['action'],
  target: string,
  at: string,
  actor = 'me',
): AuditEvent => ({
  id,
  spaceId: 's',
  actor: { id: actor, name: actor === 'me' ? '佐伯 遥' : '森 拓海', avatarUrl: null },
  action,
  target: { type: 'item', id: target, title: `題名${target}`, url: null },
  at,
})

describe('Space home', () => {
  const items = [
    item('i1', 'me', '2026-11-26T03:00:00Z'),
    item('i2', 'mori', '2026-11-20T03:00:00Z'),
  ]
  const log = [
    audit('e3', 'item.unshared', 'gone', '2026-11-21T07:30:00Z'),
    audit('e2', 'item.reshared', 'gone', '2026-11-21T06:48:00Z'),
    audit('e1', 'item.reshared', 'i1', '2026-11-26T03:00:00Z'),
  ]
  it('the ledger keeps a tombstone where an unshared item was, newest first', () => {
    const rows = ledgerRows(items, log, { id: 'me', owner: false })
    expect(rows.map((r) => (r.kind === 'item' ? r.item.id : `gone:${r.id}`))).toEqual([
      'i1',
      'gone:gone',
      'i2',
    ])
    const gone = rows[1]
    expect(gone?.kind === 'gone' && gone).toMatchObject({
      title: '題名gone',
      by: '佐伯 遥',
      sharedAt: '2026-11-21T06:48:00Z',
    })
    const other = rows[2]
    expect(other?.kind === 'item' && other.canUnshare).toBe(false)
    expect(
      ledgerRows(items, log, { id: 'x', owner: true }).every(
        (r) => r.kind !== 'item' || r.canUnshare,
      ),
    ).toBe(true)
  })
  it('filters by mine, unshared and a query on title, person or site', () => {
    const rows = ledgerRows(items, log, { id: 'me', owner: false })
    expect(filterRows(rows, 'gone', '')).toHaveLength(1)
    expect(filterRows(rows, 'mine', '')).toHaveLength(2)
    expect(filterRows(rows, 'all', '森')).toHaveLength(1)
    expect(filterRows(rows, 'all', 'example.com/i1')).toHaveLength(1)
  })
  it('readers in join order; view tabs from route sections; share events inside a thread', () => {
    expect(
      readerNames([
        { user: { name: 'B' }, joinedAt: '2026-02-01' },
        { user: { name: 'A' }, joinedAt: '2026-01-01' },
      ] as never),
    ).toEqual(['A', 'B'])
    expect(homeView('overview')).toBe('items')
    expect(homeView('activity')).toBe('activity')
    const messages = [
      { message: { createdAt: '2026-11-26T01:00:00Z' } },
      { message: { createdAt: '2026-11-26T04:00:00Z' } },
    ]
    const ev = threadEvents(messages, log, items)
    expect(ev).toEqual([
      expect.objectContaining({ title: '題名i1', version: 2, reshared: true, name: '佐伯 遥' }),
    ])
  })
})

describe('the thread sheet (17)', () => {
  const m = (id: string, role: Message['role'], attachments = 0) =>
    ({
      id,
      role,
      attachments: Array.from({ length: attachments }, () => ({})),
    }) as unknown as Message
  it('groups questions with their answers and counts what is shared, undecided and left out', () => {
    const messages = [
      m('q1', 'user'),
      m('a1', 'assistant'),
      m('q2', 'user', 1),
      m('a2', 'assistant'),
      m('q3', 'user'),
      m('a3', 'assistant'),
    ]
    const blocks = exchangesOf({
      phase: 'deciding',
      threadId: 't',
      messages,
      questions: [{ question: messages[2] as Message, answers: [], decision: null }],
      excluded: ['q3'],
      preview: [],
      ready: false,
    })
    expect(blocks.map((b) => [b.question.id, b.attached, b.decision])).toEqual([
      ['q1', false, 'in'],
      ['q2', true, null],
      ['q3', false, 'out'],
    ])
    expect(exchangeCounts(blocks)).toEqual({
      total: 6,
      count: 2,
      undecided: 2,
      out: 2,
      undecidedBlocks: 1,
    })
  })
})

let w: World
afterEach(() => w?.dispose())

describe('composers', () => {
  it('the ask composer takes the palette’s text when the panel opens (15.1 item 1)', async () => {
    w = await makeWorld({ tabs: [{ page: 'pitch', active: true }] })
    w.services.composerSeed.put('市場規模は？')
    const h = renderHook(w.services, () => useAskComposer())
    expect(h.result.current.text).toBe('')
    await settle(() => w.services.layout.setPanelOpen(true))
    await waitFor(() => h.result.current.text === '市場規模は？', 'seeded')
    expect(w.services.composerSeed.store.getState().seed).toBeNull()
    await waitFor(() => h.result.current.modelLabel !== null, 'models')
    expect(h.result.current.control.label).toEqual({
      key: 'ask.sendTo',
      vars: { company: 'Anthropic' },
    })
  })
  it('the Space composer posts without @Tiger and asks with it', async () => {
    w = await makeWorld({ tabs: [{ page: 'pitch', active: true }] })
    const h = renderHook(w.services, () => useSpaceComposer(w.world.ids.spaceThread))
    await settle(() => h.result.current.setText('メモです'))
    expect(h.result.current.control.toModel).toBe(false)
    await settle(() => h.result.current.send())
    const post = w.server.requests.filter((r) => r.route === 'postMessage').at(-1)
    expect(post?.body).toMatchObject({ content: 'メモです', askAi: false })
    await settle(() => h.result.current.setText('@Tiger 面談の日付は？'))
    expect(h.result.current.control.toModel).toBe(true)
    await settle(() => h.result.current.send())
    const ask = w.server.requests.filter((r) => r.route === 'postMessage').at(-1)
    expect(ask?.body).toMatchObject({ askAi: true })
  })
})
