import type { Citation, Message, ModelInfo, ModelRef } from '@tiger/shared'
import { type FixtureItem, type FixtureWorld, type PersonKey, ref, uid } from './fixtures'

/**
 * The conversations the design shots draw (design/final/prototype screens.js and screens2.js), as
 * the rig's private and Space threads. Times are the shots' (JST), not relative to the fixture's
 * "now". Only the rig uses this module.
 */

/** The prototype's model catalogue (screens.js modelMenu): three companies, Google without a key. */
export const DESIGN_MODELS: ModelInfo[] = [
  m('anthropic', 'claude-fable-5-2', 'Claude Fable 5.2', 'best'),
  m('anthropic', 'claude-opus-5-5', 'Claude Opus 5.5', 'best'),
  m('anthropic', 'claude-sonnet-5-5', 'Claude Sonnet 5.5', 'balanced'),
  m('anthropic', 'claude-haiku-5-5', 'Claude Haiku 5.5', 'fast'),
  m('openai', 'gpt-6.2-astra', 'GPT-6.2 Astra', 'best'),
  m('openai', 'gpt-6.2-sol', 'GPT-6.2 Sol', 'balanced'),
  m('openai', 'gpt-6-luna', 'GPT-6 Luna', 'fast'),
  m('google', 'gemini-4-carbon', 'Gemini 4 Carbon', 'best', false),
  m('google', 'gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'fast', false),
]
export const SONNET: ModelRef = { provider: 'anthropic', id: 'claude-sonnet-5-5' }

function m(
  provider: ModelInfo['provider'],
  id: string,
  label: string,
  tier: ModelInfo['tier'],
  available = true,
): ModelInfo {
  return { provider, id, label, tier, contextWindow: 200_000, available }
}

/** 14:28 today in Tokyo, as ISO. */
const jst = (hhmm: string, day = '2026-11-26') => new Date(`${day}T${hhmm}:00+09:00`).toISOString()

const PITCH = uid(201)
const REPORT = uid(208)

function cite(n: number, it: FixtureItem | undefined, quote = ''): Citation {
  if (!it) throw new Error('design-threads: missing item')
  return {
    n,
    itemId: it.item.id,
    itemVersionId: it.item.currentVersion.id,
    versionNumber: it.item.currentVersion.number,
    title: it.item.title,
    url: it.item.url,
    sourceType: it.item.sourceType,
    sharedBy: it.item.sharedBy,
    sharedAt: it.item.updatedAt,
    quote,
    available: true,
  }
}

const msg = (
  thread: string,
  n: number,
  who: PersonKey,
  role: Message['role'],
  hhmm: string,
  content: string,
  extra: Partial<Message> = {},
): Message => ({
  id: uid(n),
  threadId: thread,
  role,
  author: ref(who),
  content,
  createdAt: jst(hhmm),
  model: role === 'assistant' ? SONNET : null,
  citations: [],
  attachments: [],
  status: 'complete',
  errorCode: null,
  usage: null,
  streamSeq: null,
  ...extra,
})

export const Q_COMPARE = 'ピッチの市場規模、森さんのレポートと食い違いますか。'
export const A_COMPARE = `食い違いは2か所あります。

| 項目 | ピッチ v3 | 市場レポート |
| --- | --- | --- |
| TAM | 4,800億円[1] | 3,150億円[2] |
| 年成長率 | 18%[1] | 12.4%[2] |

- TAMの差は定義の違いです。ピッチは請求代行（BPO）を含み[1]、レポートは含みません[2]。
- SAM 1,400億円[1]は、レポートの区分と一致しています[2]。`
const A_COMPARE_SHORT =
  '食い違いは2か所です。TAMは、ピッチが4,800億円[1]、レポートが3,150億円[2]。年成長率は、ピッチが18%[1]、レポートが12.4%[2]です。'
export const Q_ATTACH = '編集中の数字で、森さんのレポートと食い違うところはありますか。'
const A_ATTACH_PART =
  '編集中の版では、食い違いが1か所ふえます。\n\nSAM 1,150億円[A1]は、レポートの区分にある1,400億円[2]と合いません。職員50人未満の'
const A_ATTACH =
  '編集中の版では、食い違いが1か所ふえます。SAM 1,150億円[A1]は、レポートの区分にある1,400億円[2]と合いません。'
export const Q_LINE = 'TAMを3,150億円に揃えた場合の一文を書いて'
const A_LINE =
  '国内の介護事業所向け業務ソフトの市場は3,150億円[2]（請求代行を除く）で、年12.4%[2]で伸びています。'
const Q_POOL = 'オプションプールを10%にすると、シード後の持分はどうなりますか。'
const A_POOL =
  'オプションプールを10%にすると、シード後の持分は、佐伯 遥が29.6%[A1]、森 拓海が22.2%[A1]、小野 美咲と柏木 蓮がそれぞれ11.1%[A1]になります。'

export type DesignThread = 'compare' | 'attached' | 'line' | 'four'

/**
 * Put one of the shots' private conversations into the rig's private thread. The last answer keeps
 * the fixture's `streamingAnswer` id (screens settle or fail it), and the attached question keeps
 * `attachedQuestion`.
 */
export function putDesignThread(
  w: FixtureWorld,
  kind: DesignThread,
  last: Partial<Message> = {},
): void {
  const t = w.ids.privateThread
  const item = (id: string) => w.items.find((x) => x.item.id === id)
  const pitch = item(PITCH)
  const report = item(REPORT)
  const pitchPage = w.pages.pitch
  const attachment = {
    url: pitchPage?.url ?? '',
    title: pitchPage?.title ?? '',
    sourceType: 'google-doc' as const,
    charCount: pitchPage?.markdown.length ?? 0,
  }
  const answerId = Number.parseInt(w.ids.streamingAnswer.slice(-12), 16)
  const askedId = Number.parseInt(w.ids.attachedQuestion.slice(-12), 16)
  const a = (n: number, hhmm: string, content: string, extra: Partial<Message> = {}) =>
    msg(t, n, 'saeki', 'assistant', hhmm, content, extra)
  const q = (n: number, hhmm: string, content: string, extra: Partial<Message> = {}) =>
    msg(t, n, 'saeki', 'user', hhmm, content, extra)
  const compare = [cite(1, pitch), cite(2, report)]
  let list: Message[]
  switch (kind) {
    case 'compare':
      list = [
        q(701, '14:28', Q_COMPARE),
        a(answerId, '14:28', A_COMPARE, { citations: compare, ...last }),
      ]
      break
    case 'attached':
      list = [
        q(askedId, '14:32', Q_ATTACH, { attachments: [attachment] }),
        a(answerId, '14:32', A_ATTACH_PART, {
          citations: [cite(2, report)],
          status: 'streaming',
          streamSeq: 3,
          ...last,
        }),
      ]
      break
    case 'line':
      list = [
        q(701, '14:36', Q_LINE),
        a(answerId, '14:36', A_LINE, { citations: [cite(2, report)], ...last }),
      ]
      break
    case 'four':
      list = [
        q(701, '14:28', Q_COMPARE),
        a(702, '14:28', A_COMPARE_SHORT, { citations: compare }),
        q(703, '14:32', Q_ATTACH, { attachments: [attachment] }),
        a(704, '14:32', A_ATTACH, { citations: [cite(2, report)] }),
        q(705, '14:36', Q_LINE),
        a(706, '14:36', A_LINE, { citations: [cite(2, report)] }),
        q(askedId, '14:41', Q_POOL, {
          attachments: [
            {
              url: w.pages.dilution?.url ?? '',
              title: w.pages.dilution?.title ?? '',
              sourceType: 'google-sheet',
              charCount: 478,
            },
          ],
        }),
        a(answerId, '14:41', A_POOL, last),
      ]
      break
  }
  w.messages[t] = list
  const thread = w.threads.find((x) => x.id === t)
  if (thread) thread.lastMessageAt = list[list.length - 1]?.createdAt ?? thread.lastMessageAt
}

/** The design's catalogue, Claude Sonnet 5.5 by default. */
export function putDesignModels(w: FixtureWorld): void {
  w.models = { models: DESIGN_MODELS, defaultModel: SONNET }
}

/**
 * The team thread of 04 (数字合わせ：ピッチと市場レポート) as the Space thread, and the record of 16d.
 */
export function putDesignSpaceThread(w: FixtureWorld): void {
  const t = w.ids.spaceThread
  const item = (id: string) => w.items.find((x) => x.item.id === id)
  const thread = w.threads.find((x) => x.id === t)
  if (thread) {
    thread.title = '数字合わせ：ピッチと市場レポート'
    thread.lastMessageAt = jst('12:31')
  }
  w.messages[t] = [
    msg(
      t,
      801,
      'mori',
      'user',
      '10:12',
      '市場レポートを読み終えました。p.9のTAMの定義が、ピッチと違います。',
    ),
    msg(t, 802, 'ono', 'user', '10:20', 'ミズナラ・キャピタルの面談は12/3（木）15:00で確定です。'),
    msg(t, 803, 'saeki', 'user', '12:16', '@Tiger ピッチとレポートの食い違いを挙げて。'),
    msg(t, 804, 'saeki', 'assistant', '12:16', A_COMPARE_SHORT, {
      citations: [cite(1, item(PITCH)), cite(2, item(REPORT))],
    }),
    msg(
      t,
      805,
      'mori',
      'user',
      '12:31',
      'TAMは請求代行を外した3,150億円に揃えましょう。市場規模の節は僕が直します。',
    ),
  ]
}

/** The record of 16d, newest first (the Space's audit log). */
export function putDesignRecord(w: FixtureWorld): void {
  const fund = w.spaces[0]?.id ?? ''
  const ev = (
    n: number,
    when: string,
    who: PersonKey,
    action: import('@tiger/shared').AuditAction,
    title: string | null,
    type: 'space' | 'member' | 'item' | 'thread' | 'export' = 'item',
    id = uid(n + 1000),
  ) => {
    const [day, hhmm] = when.split(' ') as [string, string]
    return {
      id: uid(n),
      spaceId: fund,
      actor: ref(who),
      action,
      target: { type, id, title, url: null },
      at: jst(hhmm, day),
    }
  }
  w.audit[fund] = [
    ev(
      901,
      '2026-11-26 14:43',
      'saeki',
      'thread.shared',
      '数字合わせ：ピッチと市場レポート',
      'thread',
      w.ids.spaceThread,
    ),
    ev(
      902,
      '2026-11-26 14:41',
      'saeki',
      'export.google_doc',
      'TAMを3,150億円に揃えた一文',
      'export',
    ),
    ev(903, '2026-11-26 14:36', 'saeki', 'item.shared', '希薄化シミュレーション'),
    ev(904, '2026-11-26 12:14', 'saeki', 'item.reshared', '投資家向けピッチ v3', 'item', PITCH),
    ev(905, '2026-11-25 18:40', 'ono', 'item.reshared', '#fundraising', 'item', uid(202)),
    ev(906, '2026-11-25 10:02', 'saeki', 'member.invited', null, 'member'),
    ev(
      907,
      '2026-11-23 09:02',
      'mori',
      'item.shared',
      '国内介護ソフト市場規模 2026.pdf',
      'item',
      REPORT,
    ),
    ev(
      908,
      '2026-11-21 16:30',
      'saeki',
      'item.unshared',
      'タームシート比較メモ',
      'item',
      uid(1908),
    ),
    ev(
      909,
      '2026-11-21 15:48',
      'saeki',
      'item.reshared',
      'タームシート比較メモ',
      'item',
      uid(1908),
    ),
    ev(910, '2026-10-27 09:40', 'kashiwagi', 'member.joined', null, 'member'),
    ev(911, '2026-10-20 09:12', 'saeki', 'space.created', null, 'space'),
  ]
  const u = w.usage[fund]
  if (u)
    w.usage[fund] = { ...u, inputTokens: 1_102_000, outputTokens: 138_000, budgetTokens: 2_000_000 }
}
