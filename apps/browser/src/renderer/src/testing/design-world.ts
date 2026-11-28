import type { HistoryEntry } from '@tiger/shared'
import {
  putDesignModels,
  putDesignRecord,
  putDesignSpaceThread,
  putDesignThread,
} from './design-threads'
import {
  at,
  buildItem,
  buildWorld,
  type FixturePage,
  type FixtureWorld,
  type PageKey,
  page,
  uid,
} from './fixtures'

/**
 * The rig's world: the fixture world brought closer to the design shots (design/final/prototype
 * parts.js and screens.js), so a screen compares with its shot: stand-in favicons, the pinned row,
 * the tabs and the shelf of 01-browse, forty tabs for 14, the dead page of 20c, the history of 22.
 * Unit tests keep the plain fixture world.
 */

const svg = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${body}</svg>`)}`

// Generic glyphs in real-world hues (tokens.css section 6, --mock-*), not any product's mark.
const C = {
  blue: 'oklch(0.6 0.17 258)',
  green: 'oklch(0.6 0.14 152)',
  red: 'oklch(0.6 0.2 27)',
  aubergine: 'oklch(0.3 0.09 325)',
  teal: 'oklch(0.56 0.09 200)',
  navy: 'oklch(0.3 0.09 262)',
  crimson: 'oklch(0.52 0.19 22)',
  black: 'oklch(0.2 0 0)',
  white: 'oklch(1 0 0)',
  line: 'oklch(0.9 0.004 250)',
  ink: 'oklch(0.25 0.005 250)',
  yellow: 'oklch(0.8 0.15 88)',
  violet: 'oklch(0.55 0.19 295)',
  orange: 'oklch(0.7 0.17 55)',
}
export const FAVICONS = {
  gdoc: svg(
    `<rect x="2" y="1.5" width="12" height="13" rx="2.5" fill="${C.blue}"/><path d="M5 5.5h6M5 8h6M5 10.5h3.5" stroke="${C.white}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  ),
  gsheet: svg(
    `<rect x="2" y="1.5" width="12" height="13" rx="2.5" fill="${C.green}"/><path d="M5 5h6v6H5zM5 8h6M8 5v6" stroke="${C.white}" stroke-width="1.1" fill="none"/>`,
  ),
  pdf: svg(
    `<rect x="2" y="1.5" width="12" height="13" rx="2.5" fill="${C.red}"/><path d="M5 5h6M5 7.25h4" stroke="${C.white}" stroke-width="1.2" fill="none" stroke-linecap="round"/><rect x="4.5" y="9.25" width="7" height="2.5" rx=".6" fill="${C.white}"/>`,
  ),
  chat: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="${C.aubergine}"/><path d="M6.6 4.5 5.9 11.5M10.1 4.5 9.4 11.5M4.5 6.6h7.2M4.3 9.4h7.2" stroke="${C.white}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  ),
  notes: svg(
    `<rect x="2" y="2" width="12" height="12" rx="2.5" fill="${C.white}" stroke="${C.black}" stroke-width="1.2"/><rect x="4.75" y="4.75" width="2.75" height="2.75" fill="${C.black}"/><path d="M9 5.25h2.25M9 7h2.25M4.75 9.5h6.5M4.75 11.25h4.5" stroke="${C.black}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
  ),
  mail: svg(
    `<rect x="1.5" y="3" width="13" height="10" rx="2.25" fill="${C.red}"/><path d="M3.75 5.75 8 9l4.25-3.25" stroke="${C.white}" stroke-width="1.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
  ),
  cal: svg(
    `<rect x="2" y="2" width="12" height="12" rx="2.5" fill="${C.white}" stroke="${C.line}" stroke-width="1"/><path d="M2 5.5V4.5A2.5 2.5 0 0 1 4.5 2h7A2.5 2.5 0 0 1 14 4.5v1z" fill="${C.blue}"/><path d="M6 8.2h4L7.6 12" stroke="${C.ink}" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  news: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="${C.teal}"/><path d="M5 5h6M5 5v6M5 8h4.5M5 11h6" stroke="${C.white}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  ),
  bank: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="${C.navy}"/><path d="M3.75 6.25c1.9.2 3.3 1.3 4.25 3.5.95-2.2 2.35-3.3 4.25-3.5" stroke="${C.crimson}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  code: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="${C.black}"/><path d="M6.5 6 4.5 8l2 2M9.5 6l2 2-2 2" stroke="${C.white}" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  design: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="${C.violet}"/><circle cx="8" cy="8" r="2.6" stroke="${C.white}" stroke-width="1.3" fill="none"/>`,
  ),
  analytics: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="${C.orange}"/><path d="M5 11V8.5M8 11V5M11 11V7" stroke="${C.white}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  ),
  video: svg(
    `<rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="${C.teal}"/><path d="M6.5 5.25v5.5L11 8z" fill="${C.white}"/>`,
  ),
  drive: svg(
    `<path d="M1.75 4.25A1.25 1.25 0 0 1 3 3h3.25l1.5 1.75H13a1.25 1.25 0 0 1 1.25 1.25v6A1.25 1.25 0 0 1 13 13.25H3a1.25 1.25 0 0 1-1.25-1.25z" fill="${C.yellow}"/>`,
  ),
} as const

type Fav = keyof typeof FAVICONS | null
const withFav = (p: FixturePage, fav: Fav): FixturePage => ({
  ...p,
  favicon: fav ? FAVICONS[fav] : null,
})
const web = (
  key: string,
  url: string,
  title: string,
  fav: Fav = null,
  sourceType: FixturePage['sourceType'] = 'web',
) => withFav(page(key, url, title, sourceType, `# ${title}\n\n${title}の本文。`), fav)

const FAV_OF: Partial<Record<PageKey, Fav>> = {
  pitch: 'gdoc',
  dilution: 'gsheet',
  slack: 'chat',
  notion: 'notes',
  news: 'news',
  gmail: 'mail',
  bank: 'bank',
  hireplan: 'notes',
  kpi: 'gsheet',
  mhlwpdf: 'pdf',
  investors: 'gsheet',
}

/** Pages the design's tabs show that the plain fixture world does not have. */
const EXTRA_PAGES: FixturePage[] = [
  web(
    'pdf',
    'https://drive.google.com/file/d/1Qx9KaigoMarket/view',
    '国内介護ソフト市場規模 2026.pdf',
    'pdf',
    'pdf',
  ),
  web('mizunara', 'https://mizunara-capital.jp/policy', 'ミズナラ・キャピタル｜投資方針'),
  web(
    'mizunaraMemo',
    'https://www.notion.so/kotonoha/mensetsu-mizunara-77b1',
    '面談メモ：ミズナラ・キャピタル',
    'notes',
    'notion',
  ),
  web('cal', 'https://calendar.google.com/calendar/u/0/r/month', 'カレンダー — 2026年11月', 'cal'),
  web(
    'cal12',
    'https://calendar.google.com/calendar/u/0/r/month/2026/12/1',
    'カレンダー — 2026年12月',
    'cal',
  ),
  web('slackpin', 'https://kotonoha.slack.com/', 'コトノハ — チャット', 'chat'),
  web('notionpin', 'https://www.notion.so/kotonoha', 'コトノハ — ノート', 'notes'),
  web('codepin', 'https://github.com/kotonoha/app', 'kotonoha/app', 'code'),
  web('drive', 'https://drive.google.com/drive/my-drive', 'マイドライブ', 'drive'),
  web('jkiss', 'https://startup-houmu.jp/guide/j-kiss', 'J-KISS 型新株予約権の手引き'),
  web('dead', 'https://startup-houmu.jp/guide/j-kiss-2027', 'startup-houmu.jp'),
  web(
    'compete',
    'https://docs.google.com/document/d/1CmpKaigo6/edit',
    '競合比較',
    'gdoc',
    'google-doc',
  ),
  web(
    'plan',
    'https://docs.google.com/document/d/1BizPlan2729/edit',
    '事業計画 2027–2029',
    'gdoc',
    'google-doc',
  ),
  web(
    'schedule',
    'https://docs.google.com/document/d/1SeedSched/edit',
    'シード調達スケジュール',
    'gdoc',
    'google-doc',
  ),
  web(
    'termsheet',
    'https://docs.google.com/document/d/1TermCmp/edit',
    'タームシート比較メモ',
    'gdoc',
    'google-doc',
  ),
  web(
    'faq',
    'https://www.notion.so/kotonoha/soutei-mondo-55e2',
    '想定問答：シードラウンド',
    'notes',
    'notion',
  ),
  web(
    'interviews',
    'https://www.notion.so/kotonoha/interview-6-9a10',
    'インタビュー記録：訪問介護6事業所',
    'notes',
    'notion',
  ),
  web(
    'spec',
    'https://www.notion.so/kotonoha/seikyu-renkei-b71d',
    '請求ソフト連携 仕様',
    'notes',
    'notion',
  ),
  web(
    'capnote',
    'https://startup-note.jp/articles/cap-table-first',
    'シード期の資本政策で先に決めること',
  ),
  web('pr', 'https://github.com/kotonoha/app/pull/482', '#482 請求ソフト連携の再試行', 'code'),
  web('design', 'https://www.figma.com/design/Kp3/pitch-figures', 'ピッチ資料の図版', 'design'),
  web(
    'invoice',
    'https://app.kaikei-cloud.jp/invoices/2026-11',
    '請求書 11月分 — 会計',
    'analytics',
  ),
  web('demo', 'https://kotonoha.example/demo/draft', 'デモ動画：記録の下書き', 'video'),
  web(
    'mhlw',
    'https://www.mhlw.go.jp/topics/kaigo/osirase/jigyo',
    '介護保険事業状況報告｜厚生労働省',
  ),
  web(
    'search1',
    'https://www.google.com/search?q=%E8%A8%AA%E5%95%8F%E4%BB%8B%E8%AD%B7',
    '訪問介護 記録 時間 調査 — 検索',
  ),
  web(
    'search2',
    'https://www.google.com/search?q=%E6%96%B0%E6%A0%AA',
    '新株予約権 税制適格 要件 — 検索',
  ),
  web(
    'loanSearch',
    'https://www.google.com/search?q=%E4%BD%8F%E5%AE%85%E3%83%AD%E3%83%BC%E3%83%B3',
    '住宅ローン 借り換え 比較 — 検索',
  ),
  web('sumai', 'https://sumai-soudan.example/karikae', '借り換えシミュレーション｜すまい相談室'),
]

// The exact Markdown the prototype's sheets show (prototype mocks.js PITCH, GRID_ROWS).
const PITCH = {
  title: '投資家向けピッチ v3',
  meta: '株式会社コトノハ｜シードラウンド｜2027年3月クローズ予定',
  problem:
    '訪問介護の職員は、勤務時間の23%を記録と転記に使っています。記録は紙と音声メモに散らばり、請求ソフトへは手で入力し直しています。',
  solution:
    '音声と手書きメモから介護記録の下書きをつくり、請求ソフトへ転記します。導入14事業所で、記録時間は1人あたり1日41分減りました。',
  market: [
    ['TAM', '国内の介護事業所向け業務ソフト', '4,800億円'],
    ['SAM', '訪問・通所の中小事業所（職員50人未満）', '1,400億円'],
    ['SOM', '3年で獲得できる範囲', '38億円'],
  ],
  growth: '年成長率は18%と見込んでいます。',
  raise: ['調達額：1.5億円（シード）', '使途：開発60%、導入支援25%、営業15%', 'ランウェイ：18か月'],
}

/** The pitch deck as Markdown; `edited`: after the two edits that are not in the shared 第2版 (10a). */
export function pitchMarkdown(edited = false): string {
  const m = PITCH.market.map((r) => r.slice())
  if (edited && m[1]) m[1][2] = '1,150億円'
  const growth = edited
    ? '年成長率は18%と見込んでいます（自社パイプラインの実績から推計）。'
    : PITCH.growth
  return [
    `# ${PITCH.title}`,
    '',
    PITCH.meta,
    '',
    '## 1. 課題',
    '',
    PITCH.problem,
    '',
    '## 2. 解決策',
    '',
    PITCH.solution,
    '',
    '## 3. 市場規模',
    '',
    '| 区分 | 定義 | 規模 |',
    '| --- | --- | --- |',
    ...m.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} |`),
    '',
    growth,
    '',
    '## 4. 調達の概要',
    '',
    ...PITCH.raise.map((r) => `- ${r}`),
    '',
    '![図1：記録業務にかかる時間の内訳]',
  ].join('\n')
}

const GRID_ROWS = [
  ['', '調達前', 'シード後', 'シリーズA後（想定）'],
  ['佐伯 遥', '40.0%', '32.0%', '25.6%'],
  ['森 拓海', '30.0%', '24.0%', '19.2%'],
  ['小野 美咲', '15.0%', '12.0%', '9.6%'],
  ['柏木 蓮', '15.0%', '12.0%', '9.6%'],
  ['オプションプール', '—', '4.0%', '3.2%'],
  ['シード投資家', '—', '16.0%', '12.8%'],
  ['シリーズA投資家', '—', '—', '20.0%'],
  ['合計', '100.0%', '100.0%', '100.0%'],
  ['発行済株式数', '1,000,000', '1,250,000', '1,562,500'],
  ['調達額', '—', '1.5億円', '6.0億円'],
  ['プレマネー評価額', '—', '7.9億円', '24.0億円'],
  ['ポストマネー評価額', '—', '9.4億円', '30.0億円'],
]
function gridMarkdown(): string {
  const [head, ...rows] = GRID_ROWS
  const line = (r: string[]) => `| ${r.join(' | ')} |`.replace('|  |', '| |')
  return [
    '# 希薄化シミュレーション',
    '',
    '## 希薄化',
    '',
    line(head as string[]),
    '| --- | --- | --- | --- |',
    ...rows.map(line),
  ].join('\n')
}

/** Minutes before NOW (2026-11-26 12:14 JST) of the times the design's bylines print. */
const MIN = {
  yesterday1840: 17 * 60 + 34,
  nov23_0902: 3 * 1440 + 3 * 60 + 12,
  nov21_1726: 4 * 1440 + 18 * 60 + 48,
  nov20_1015: 6 * 1440 + 1 * 60 + 59,
  nov18_1931: 7 * 1440 + 16 * 60 + 43,
}

export async function designWorld(): Promise<FixtureWorld> {
  const world = await buildWorld()
  for (const [k, fav] of Object.entries(FAV_OF)) {
    const p = world.pages[k]
    if (p) world.pages[k] = withFav(p, fav ?? null)
  }
  for (const p of EXTRA_PAGES) world.pages[p.key] = p
  // The pitch deck and the dilution grid as the prototype's sheets print them; the Space holds the
  // pitch at 第2版 with the same text (01), and a screen that needs it stale edits the page (10a).
  const pitchPage = { ...(world.pages.pitch as FixturePage), markdown: pitchMarkdown() }
  world.pages.pitch = pitchPage
  world.pages.dilution = { ...(world.pages.dilution as FixturePage), markdown: gridMarkdown() }
  const pi = world.items.findIndex((x) => x.item.id === uid(201))
  const pitchItem = world.items[pi]
  if (pitchItem) {
    const rebuilt = await buildItem(
      {
        n: 201,
        space: 'fund',
        page: 'pitch',
        by: 'saeki',
        sharedMinutesAgo: 3 * 1440,
        versions: [
          { by: 'saeki', minutesAgo: 3 * 1440 },
          { by: 'saeki', minutesAgo: 0 },
        ],
      },
      pitchPage,
    )
    world.items[pi] = rebuilt
  }
  // #fundraising moved on after its fifth version (the design draws it stale: open ring, hollow seal).
  const slack = world.pages.slack
  if (slack)
    world.pages.slack = {
      ...slack,
      markdown: `${slack.markdown}\n**柏木 蓮**: 導入先の継続率、10月末で14事業所中13です。`,
    }

  // Bylines of the shelf in 01: #fundraising 小野・第5版・昨日18:40, 資本政策メモ 11/20 10:15, KPI 11/18 19:31.
  const retime = async (url: string, minutesAgo: number) => {
    const i = world.items.findIndex((x) => x.item.url === url)
    const it = world.items[i]
    if (!it) return
    const updatedAt = at(minutesAgo)
    const [current, ...older] = it.versions
    if (!current) return
    world.items[i] = {
      ...it,
      versions: [{ ...current, capturedAt: updatedAt }, ...older],
      item: {
        ...it.item,
        updatedAt,
        currentVersion: { ...it.item.currentVersion, capturedAt: updatedAt },
      },
    }
  }
  await retime(world.pages.slack?.url ?? '', MIN.yesterday1840)
  await retime(world.pages.notion?.url ?? '', MIN.nov20_1015)
  await retime(world.pages.kpi?.url ?? '', MIN.nov18_1931)

  const pdf = world.pages.pdf as FixturePage
  const memo = world.pages.mizunaraMemo as FixturePage
  world.items.push(
    await buildItem(
      {
        n: 208,
        space: 'fund',
        page: 'pitch',
        by: 'mori',
        sharedMinutesAgo: MIN.nov23_0902,
        versions: [{ by: 'mori', minutesAgo: MIN.nov23_0902 }],
      },
      pdf,
    ),
    await buildItem(
      {
        n: 209,
        space: 'fund',
        page: 'pitch',
        by: 'ono',
        sharedMinutesAgo: MIN.nov21_1726 + 1440,
        versions: [
          { by: 'ono', minutesAgo: MIN.nov21_1726 + 1440 },
          { by: 'ono', minutesAgo: MIN.nov21_1726 },
        ],
      },
      memo,
    ),
  )
  world.items.sort((a, b) => Date.parse(b.item.updatedAt) - Date.parse(a.item.updatedAt))
  world.spaces = world.spaces.map((s) => ({
    ...s,
    itemCount: world.items.filter((i) => i.item.spaceId === s.id).length,
  }))

  // 22: what this Mac opened lately.
  const h = (id: string, key: string, hhmm: string): HistoryEntry => {
    const p = world.pages[key] as FixturePage
    const [hh, mm] = hhmm.split(':').map(Number) as [number, number]
    const minutesAgo = 12 * 60 + 14 - (hh * 60 + mm)
    return { id, url: p.url, title: p.title, visitedAt: at(minutesAgo), visitCount: 1 }
  }
  world.history = [
    h('dh1', 'dilution', '12:10'),
    h('dh2', 'news', '11:58'),
    h('dh3', 'jkiss', '11:41'),
    h('dh4', 'search2', '11:40'),
    h('dh5', 'mizunara', '11:20'),
    h('dh6', 'cal12', '10:05'),
  ]
  // The panel's conversation and the model catalogue of 02 (most shots with the panel open draw it).
  putDesignModels(world)
  // The prototype's address for the member (screens2.js EMAIL).
  world.me = { ...world.me, email: 'saeki@kotonoha.example' }
  putDesignThread(world, 'compare')
  putDesignSpaceThread(world)
  putDesignRecord(world)
  return world
}
