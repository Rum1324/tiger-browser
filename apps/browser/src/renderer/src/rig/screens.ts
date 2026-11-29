import type { TigerClient } from '@tiger/client'
import type { Download } from '@tiger/shared'
import type { UiPrefs } from '../app/prefs'
import type { Route } from '../app/router'
import type { AppServices } from '../app/services'
import { putDesignThread } from '../testing/design-threads'
import { pitchMarkdown } from '../testing/design-world'
import type { FakeEngine, FakeTabSpec } from '../testing/fake-engine'
import type { FixtureServer } from '../testing/fixture-server'
import { type FixtureWorld, uid } from '../testing/fixtures'

/**
 * The rig's catalogue: every screen it can open by name, in a given state. A designed screen gets an
 * entry here named like its design shot (design/final/shots/<name>.png) so the two can be compared
 * side by side. `harness/*` screens draw the developer harness; `app/*` screens draw the product
 * shell (placeholders until the designed components land).
 */
export interface RigContext {
  world: FixtureWorld
  engine: FakeEngine
  server: FixtureServer
  client: TigerClient
  /** Product-shell screens only. */
  services: AppServices | null
}

export interface RigScreen {
  name: string
  /** `gallery`: the base components in their states (rig/Gallery.tsx), no app around them. */
  kind: 'app' | 'harness' | 'gallery'
  description: string
  tabs?: FakeTabSpec[]
  privateWindow?: boolean
  signedIn?: boolean
  route?: Route
  panelOpen?: boolean
  firstRunDone?: boolean
  /** UI prefs at boot (sidebar collapsed, widths). */
  prefs?: Partial<UiPrefs>
  /** A theme the screen is drawn in whatever `?theme=` says (the dark design shots). */
  theme?: 'light' | 'dark'
  /** The design shot this screen is compared with: design/final/shots/<shot>.png. */
  shot?: string
  /** Change the fixture world before the engine and the server are built from it. */
  edit?: (world: FixtureWorld) => void
  /** Bring the stores into the screen's state (after sign-in and the first loads). */
  setup?: (ctx: RigContext) => Promise<void> | void
}

// The pinned row and the tabs of the design's 資金調達 2027 (prototype screens.js FUND).
const PINS: FakeTabSpec[] = ['gmail', 'cal', 'slackpin', 'notionpin', 'codepin', 'drive'].map(
  (page) => ({ page, pinned: true }),
)
const BROWSING: FakeTabSpec[] = [
  ...PINS,
  { page: 'pitch', active: true },
  { page: 'pdf' },
  { page: 'notion' },
  { page: 'slack' },
  { page: 'news' },
  { page: 'mizunara' },
  { page: 'bank' },
  { page: 'hireplan' },
]

const activate = (key: string): FakeTabSpec[] =>
  BROWSING.map((t) => ({ ...t, active: t.page === key }))

// 03, 03c, 10c (prototype FUND_NAV): the pitch tab navigated to the dilution grid.
const FUND_NAV: FakeTabSpec[] = BROWSING.map((t) =>
  t.page === 'pitch' ? { page: 'dilution', active: true } : { ...t, active: false },
)

/** Type into a React-controlled input as a member would (the native setter, then an input event). */
const typeInto = (selector: string, text: string) => {
  const el = document.querySelector<HTMLInputElement>(selector)
  if (!el) throw new Error(`rig: no ${selector}`)
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  set?.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

const waitUntil = async (check: () => boolean, timeoutMs = 3000) => {
  const end = Date.now() + timeoutMs
  while (!check()) {
    if (Date.now() > end) throw new Error('rig: state not reached')
    await new Promise((r) => setTimeout(r, 10))
  }
}

export const RIG_SCREENS: RigScreen[] = [
  {
    name: 'ui/components',
    kind: 'gallery',
    description: 'The base components in their states, on the amber frame.',
  },
  // ── The developer harness (proves the rig before the designed screens exist) ──
  {
    name: 'harness/signed-out',
    kind: 'harness',
    description: 'Harness, signed out: the dev sign-in form.',
    tabs: BROWSING,
    signedIn: false,
  },
  {
    name: 'harness/signed-in',
    kind: 'harness',
    description: 'Harness, signed in to 資金調達 2027 with shared items and threads.',
    tabs: BROWSING,
  },
  {
    name: 'harness/share-preview',
    kind: 'harness',
    description: 'Harness with the share preview of the news article open.',
    tabs: activate('news'),
    setup: ({ client, engine }) => client.share.begin(engine.state.activeTabId as string),
  },
  {
    name: 'harness/capture-blocked',
    kind: 'harness',
    description: 'Harness after trying to capture the mail tab: refused by the blocklist.',
    tabs: activate('gmail'),
    setup: async () => {
      await waitUntil(() => !!document.querySelector('[data-testid="capture"]'))
      // The harness keeps the capture result in component state: press its button like a member.
      const button = document.querySelector<HTMLButtonElement>('[data-testid="capture"]')
      if (button) {
        button.disabled = false
        button.click()
      }
    },
  },

  // ── The product shell, one entry per page state and surface ──
  {
    name: 'app/page-fresh',
    kind: 'app',
    description: 'Pitch deck, shared in this Space (v2).',
    tabs: activate('pitch'),
  },
  {
    name: 'app/page-stale',
    kind: 'app',
    description: 'Capital policy memo: the page changed after it was shared.',
    tabs: activate('notion'),
    setup: async ({ services, engine }) => {
      await services?.pageShare.checkStale(engine.state.activeTabId as string)
    },
  },
  {
    name: 'app/page-local',
    kind: 'app',
    description: 'News article that stays on this Mac.',
    tabs: activate('news'),
  },
  {
    name: 'app/page-elsewhere',
    kind: 'app',
    description: 'Hiring plan, shared in 採用 only.',
    tabs: activate('hireplan'),
  },
  {
    name: 'app/page-blocked',
    kind: 'app',
    description: 'Mail: cannot be shared.',
    tabs: activate('gmail'),
  },
  {
    name: 'app/page-private',
    kind: 'app',
    description: 'A private window: no hue, nothing shareable.',
    tabs: [{ page: 'news', active: true }],
    privateWindow: true,
  },
  {
    name: 'app/page-pending',
    kind: 'app',
    description: 'The item index is still loading.',
    tabs: activate('pitch'),
    setup: ({ client, server }) => {
      server.holdRoute('listItemIndex')
      client.urlShare.reset()
      void client.urlShare.start(client.spaces.store.getState().list.map((s) => s.id))
    },
  },
  {
    name: 'app/page-just-shared',
    kind: 'app',
    description: 'Right after sharing the news article (with undo).',
    tabs: activate('news'),
    setup: async ({ client, engine }) => {
      await client.share.begin(engine.state.activeTabId as string)
      await client.share.confirm()
    },
  },
  {
    name: 'app/ask-panel',
    kind: 'app',
    description: 'Ask panel open on the private thread, an answer still streaming.',
    tabs: activate('pitch'),
    panelOpen: true,
  },
  {
    name: 'app/space-home',
    kind: 'app',
    description: 'Space home.',
    tabs: BROWSING,
    route: { name: 'space-home', section: 'overview' },
  },
  {
    name: 'app/settings',
    kind: 'app',
    description: 'Settings.',
    tabs: BROWSING,
    route: { name: 'settings', section: 'general' },
  },
  {
    name: 'app/item',
    kind: 'app',
    description: 'A shared item.',
    tabs: BROWSING,
    route: { name: 'item', itemId: uid(202) },
  },
  {
    name: 'app/new-tab',
    kind: 'app',
    description: 'A new tab.',
    tabs: [...BROWSING.map((t) => ({ ...t, active: false })), { page: '', active: true }],
  },
  {
    name: 'app/sign-in',
    kind: 'app',
    description: 'Signed out, sign-in surface.',
    tabs: BROWSING,
    signedIn: false,
    route: { name: 'sign-in' },
  },
  {
    name: 'app/first-run',
    kind: 'app',
    description: 'First run.',
    tabs: [{ page: '', active: true }],
    signedIn: false,
    firstRunDone: false,
  },
  {
    name: 'app/palette',
    kind: 'app',
    description: 'Command palette open over the page.',
    tabs: activate('pitch'),
    setup: ({ services }) => {
      if (services) services.shortcuts.dispatch('toggle-command')
    },
  },
  {
    name: 'app/shared-menu',
    kind: 'app',
    description: 'The menu behind 「共有中」 on the pitch deck (DESIGN.md 10.5; no shot).',
    tabs: activate('pitch'),
    setup: async ({ services }) => {
      await waitUntil(() => !!document.querySelector('[data-state="fresh"] .st-main'), 5000)
      document.querySelector<HTMLButtonElement>('[data-state="fresh"] .st-main')?.click()
      await waitUntil(() => services?.overlay.store.getState().open?.surface === 'menu', 5000)
    },
  },
  {
    name: 'app/page-unknown',
    kind: 'app',
    description:
      'The item index failed to load: 「共有の状態を確認できません」 with 「もう一度確認」.',
    tabs: activate('pitch'),
    setup: async ({ client, server }) => {
      server.failRoute('listItemIndex', 'internal')
      client.urlShare.reset()
      await client.urlShare.start(client.spaces.store.getState().list.map((s) => s.id))
    },
  },
  {
    name: 'app/share-sheet',
    kind: 'app',
    description: 'Share sheet with the preview of the news article.',
    tabs: activate('news'),
    setup: ({ services }) => {
      if (services) services.shortcuts.dispatch('share-tab')
    },
  },
]

// ── The design shots (design/final/shots/<name>.png), one entry each ─────────
//
// Each entry brings the app into the state its shot shows, as far as the fixture world and the
// contracts allow (DESIGN.md 14 lists what the code cannot do yet). Until the designed components
// land, these draw the plain placeholders; `pnpm rig:compare <name>` puts both side by side.

const activeTab = (ctx: RigContext) => ctx.engine.state.activeTabId as string
const svc = (ctx: RigContext) => {
  if (!ctx.services) throw new Error('rig: an app screen without services')
  return ctx.services
}
const overlayShown = (ctx: RigContext, surface: string) =>
  waitUntil(() => svc(ctx).overlay.store.getState().open?.surface === surface)

const messagesOf = (w: FixtureWorld) => w.messages[w.ids.privateThread] ?? []
const settleAnswer = (
  w: FixtureWorld,
  patch: Partial<NonNullable<ReturnType<typeof messagesOf>[number]>>,
) => {
  w.messages[w.ids.privateThread] = messagesOf(w).map((m) =>
    m.id === w.ids.streamingAnswer ? { ...m, streamSeq: null, ...patch } : m,
  )
}

/** The pitch deck after the two edits the Space's 第2版 does not have (10a, 03b, 09, 09b). */
const editPitch = (w: FixtureWorld) => {
  const p = w.pages.pitch
  if (p) w.pages.pitch = { ...p, markdown: pitchMarkdown(true) }
}

// Forty tabs (prototype screens.js MANY): the pinned row and 34 tabs, #fundraising active.
const MANY_TABS: FakeTabSpec[] = [
  ...PINS,
  ...[
    'pitch',
    'pdf',
    'notion',
    'dilution',
    'slack',
    'mizunara',
    'news',
    'jkiss',
    'gmail',
    'bank',
    'kpi',
    'compete',
    'mhlwpdf',
    'hireplan',
    'investors',
    'plan',
    'schedule',
    'mhlw',
    'search1',
    'demo',
    'termsheet',
    'https://accounts.google.com/v3/signin/identifier',
    'https://my.1password.com/vaults/all',
    'http://localhost:5173/admin',
    'pr',
    'spec',
    'faq',
    'interviews',
    'https://www.e-tax.nta.go.jp/',
    'capnote',
    'search2',
    'cal12',
    'invoice',
    'design',
  ].map((page) => ({ page, active: page === 'slack', pinned: false })),
]

// The list of 15b (prototype screens2.js downloadsPopover), every Download.state.
const minutesBefore = (m: number) =>
  new Date(Date.parse('2026-11-26T03:14:00.000Z') - m * 60_000).toISOString()
const ALL_DOWNLOADS: Download[] = [
  {
    id: 'dl-progressing',
    url: 'https://drive.google.com/file/d/1Qx9KaigoMarket/download',
    filename: '国内介護ソフト市場規模_2026.pdf',
    savePath: null,
    state: 'progressing',
    receivedBytes: 4_200_000,
    totalBytes: 18_600_000,
    startedAt: minutesBefore(-130),
  },
  {
    id: 'dl-completed',
    url: 'https://docs.google.com/spreadsheets/d/1Zt4wPq0Lm/export?format=xlsx',
    filename: '希薄化シミュレーション.xlsx',
    savePath: '/Users/saeki/Downloads/希薄化シミュレーション.xlsx',
    state: 'completed',
    receivedBytes: 48_000,
    totalBytes: 48_000,
    startedAt: minutesBefore(-128),
  },
  {
    id: 'dl-completed-2',
    url: 'https://biz.tsubamebank.co.jp/statements/202611.csv',
    filename: 'tsubame_meisai_202611.csv',
    savePath: '/Users/saeki/Downloads/tsubame_meisai_202611.csv',
    state: 'completed',
    receivedBytes: 12_000,
    totalBytes: 12_000,
    startedAt: minutesBefore(-126),
  },
  {
    id: 'dl-interrupted',
    url: 'https://www.mhlw.go.jp/content/kaigo-hoshu-kaitei-gaiyo.pdf',
    filename: 'kaigo-hoshu-kaitei-gaiyo.pdf',
    savePath: null,
    state: 'interrupted',
    receivedBytes: 300_000,
    totalBytes: 2_100_000,
    startedAt: minutesBefore(30),
  },
  {
    id: 'dl-cancelled',
    url: 'https://www.figma.com/file/Kp3/export/pitch-figures.zip',
    filename: 'pitch-figures.zip',
    savePath: null,
    state: 'cancelled',
    receivedBytes: 0,
    totalBytes: 9_400_000,
    startedAt: minutesBefore(17 * 60 + 9),
  },
]

interface ShotSpec extends Omit<RigScreen, 'name' | 'kind' | 'shot'> {}

const shot = (name: string, spec: ShotSpec): RigScreen => ({
  name,
  kind: 'app',
  shot: name,
  ...spec,
})
const dark = (name: string, base: RigScreen): RigScreen => ({
  ...base,
  name,
  shot: name,
  theme: 'dark',
  description: `${base.description} Dark theme.`,
})

const browse = shot('01-browse', {
  description: 'A Google Doc the Space holds at v2, unchanged: fresh.',
  tabs: activate('pitch'),
})
const askPanel = shot('02-ask-panel', {
  description: 'The private thread with a cited answer, the panel open.',
  tabs: activate('pitch'),
  panelOpen: true,
  edit: (w) => putDesignThread(w, 'compare'),
  setup: async (ctx) => {
    // 02 draws the ledger expanded and a question being typed.
    svc(ctx).askUi.setState({ ledgerFolded: false })
    svc(ctx).composerSeed.put('TAMを3,150億円に揃えた場合の一文を書いて')
    await waitUntil(() => !!document.querySelector('.composer-input'))
  },
})
const spaceHome = shot('04-space-home', {
  description: 'Space home: the ledger and the team thread.',
  tabs: BROWSING,
  route: { name: 'space-home', section: 'items' },
})
const privateWindow = shot('05b-private-window', {
  description: 'A private window: no Space, no hue, no shelf, no ask button.',
  tabs: [{ page: '', active: true }, { page: 'loanSearch' }, { page: 'sumai' }],
  privateWindow: true,
})
const shareThread = shot('17-share-thread-confirm', {
  description: 'Sharing the private thread: the attached question is still undecided.',
  tabs: activate('pitch'),
  panelOpen: true,
  edit: (w) => {
    editPitch(w)
    putDesignThread(w, 'four')
  },
  setup: async (ctx) => {
    await svc(ctx).pageShare.checkStale(activeTab(ctx))
    const { shareThreadActions } = await import('../features/share-thread')
    void shareThreadActions(ctx.client, svc(ctx).overlay).present(ctx.world.ids.privateThread)
    await overlayShown(ctx, 'share-thread')
    await waitUntil(() => ctx.client.shareThread.store.getState().phase === 'deciding')
    ctx.client.shareThread.decide(uid(703), 'include')
  },
})
const settings = shot('19-settings', {
  description:
    'Settings: two sites never shared, Google Drive connected, one remembered permission.',
  tabs: BROWSING,
  route: { name: 'settings', section: 'general' },
  edit: (w) => {
    w.settings.userBlockedHosts = ['kaikei-cloud.jp', 'line.me']
  },
  setup: async (ctx) => {
    ctx.engine.google = { connected: true, email: ctx.world.me.email, configured: true }
    ctx.engine.emit('google.changed', ctx.engine.google)
    ctx.engine.permissions = [
      {
        origin: 'https://meet.kotonoha.example',
        permission: 'microphone',
        allow: true,
        decidedAt: '2026-11-20T01:00:00.000Z',
      },
    ]
    await svc(ctx).permissions.loadRemembered()
    await waitUntil(() => !!ctx.client.google.store.getState().connection?.connected)
  },
})
const itemDetail = shot('21-item-detail', {
  description: 'The pitch deck as the Space holds it, with its versions.',
  tabs: BROWSING,
  route: { name: 'item', itemId: uid(201) },
})

export const DESIGN_SCREENS: RigScreen[] = [
  browse,
  askPanel,
  shot('03-share-preview', {
    description: 'First share of the dilution grid: the preview in the sheet.',
    tabs: FUND_NAV,
    setup: async (ctx) => {
      svc(ctx).shortcuts.dispatch('share-tab')
      await overlayShown(ctx, 'share')
      await waitUntil(() => ctx.client.share.store.getState().phase === 'preview')
    },
  }),
  shot('03b-share-update', {
    description: 'A new version of the edited pitch deck: the preview with the changed lines.',
    tabs: activate('pitch'),
    edit: editPitch,
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
      svc(ctx).shortcuts.dispatch('share-tab')
      await overlayShown(ctx, 'share')
      await waitUntil(() => ctx.client.share.store.getState().phase === 'preview')
      // The version text arrives after the preview: wait for the changed-line marks.
      await waitUntil(() => !!document.querySelector('.md-line--diff'))
    },
  }),
  shot('03c-crossing', {
    description: 'The share sequence frozen 150 ms after the server answered (DESIGN.md 6.1).',
    tabs: FUND_NAV,
    setup: async (ctx) => {
      await ctx.client.share.begin(
        activeTab(ctx),
        ctx.client.spaces.store.getState().currentSpaceId,
      )
      await ctx.client.share.confirm()
      await waitUntil(() => !!document.querySelector('.edge-ring--arm'))
      for (const a of document.getAnimations()) {
        a.pause()
        a.currentTime = 150
      }
    },
  }),
  shot('03c-shared', {
    description: 'Just shared: closed ring, the item first on the shelf, undo in the capsule.',
    tabs: FUND_NAV,
    setup: async (ctx) => {
      await ctx.client.share.begin(
        activeTab(ctx),
        ctx.client.spaces.store.getState().currentSpaceId,
      )
      await ctx.client.share.confirm()
    },
  }),
  spaceHome,
  shot('05-cannot-share', {
    description: 'A bank page: blocked, with the reason popover.',
    tabs: activate('bank'),
    setup: async (ctx) => {
      const { pageShareActions } = await import('../features/page-share')
      void pageShareActions(svc(ctx), () => activeTab(ctx)).showBlockedReason()
      await overlayShown(ctx, 'blocked-reason')
    },
  }),
  privateWindow,
  shot('06-first-run', {
    description: 'First run: signed in, no Space yet; the first Space being named.',
    tabs: [{ page: '', active: true }],
    firstRunDone: false,
    edit: (w) => {
      w.spaces = []
      w.items = []
      w.threads = []
    },
    setup: async () => {
      await waitUntil(() => !!document.querySelector('[data-testid="first-run-name"]'))
      typeInto('[data-testid="first-run-name"]', '資金調達 2027')
      await new Promise((r) => setTimeout(r, 30))
    },
  }),
  dark('07-dark-01-browse', browse),
  dark('07-dark-02-ask-panel', askPanel),
  dark('07-dark-04-space-home', spaceHome),
  dark('07-dark-05b-private-window', privateWindow),
  shot('08-command', {
    description: 'The command palette over a news page, 「市場」 typed.',
    tabs: activate('news'),
    edit: (w) => {
      w.history = [
        {
          id: 'h-market-1',
          url: 'https://www.google.com/search?q=%E4%BB%8B%E8%AD%B7%E3%82%BD%E3%83%95%E3%83%88',
          title: '介護ソフト 市場規模 2026 — 検索',
          visitedAt: '2026-11-25T05:00:00.000Z',
          visitCount: 2,
        },
        {
          id: 'h-market-2',
          url: 'https://care-keizai.jp/articles/2026/11/houmon-jigyosho',
          title: '訪問介護の市場、事業所数は3年連続で減少',
          visitedAt: '2026-11-22T05:00:00.000Z',
          visitCount: 1,
        },
        ...w.history,
      ]
    },
    setup: async (ctx) => {
      const { presentPalette } = await import('../features/palette')
      void presentPalette(svc(ctx), 'commands', '市場')
      await overlayShown(ctx, 'palette')
      await waitUntil(() => !!document.querySelector('.pal-row[data-row-kind="ask"]'))
      await new Promise((r) => setTimeout(r, 150))
    },
  }),
  shot('09-attach-preview', {
    description: 'The attach sheet for the edited pitch deck.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      settleAnswer(w, { status: 'complete' })
      editPitch(w)
    },
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
      const { attachActions } = await import('../features/attach')
      void attachActions(ctx.client, svc(ctx).overlay, () => activeTab(ctx)).present()
      await overlayShown(ctx, 'attach')
      await waitUntil(() => !!document.querySelector('.md-line--diff'))
    },
  }),
  shot('09b-attached', {
    description: 'The edited pitch deck attached to the next question: dashed frame and chips.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      settleAnswer(w, { status: 'complete' })
      editPitch(w)
    },
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
      const thread = await ctx.client.threads.ensurePrivateThread()
      if (!thread) throw new Error('rig: no private thread')
      await ctx.client.threads.beginAttach(thread.id, activeTab(ctx))
      ctx.client.threads.confirmAttach()
    },
  }),
  shot('10a-stale', {
    description: 'The pitch deck changed after it was shared: stale.',
    tabs: activate('pitch'),
    edit: editPitch,
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
    },
  }),
  shot('10b-shared-elsewhere', {
    description: 'The hiring plan, shared in 採用 only.',
    tabs: activate('hireplan'),
  }),
  shot('10c-after-navigation', {
    description: 'The pitch tab navigated to the dilution grid, which stays on this Mac (local).',
    tabs: FUND_NAV,
  }),
  shot('11-unshare-confirm', {
    description: 'Unsharing the pitch deck from the menu behind 「共有中」: the confirmation.',
    tabs: activate('pitch'),
    setup: async (ctx) => {
      const { presentUnshare } = await import('../features/unshare')
      void presentUnshare(ctx.client, svc(ctx).overlay, uid(201))
      await overlayShown(ctx, 'unshare')
    },
  }),
  shot('11b-citation-unavailable', {
    description: 'An answer whose cited source was unshared.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      putDesignThread(w, 'compare')
      w.messages[w.ids.privateThread] = messagesOf(w).map((m) => ({
        ...m,
        citations: m.citations.map((c) =>
          c.n === 1
            ? { ...c, quote: 'TAM｜国内の介護事業所向け業務ソフト｜4,800億円' }
            : { ...c, available: false },
        ),
      }))
    },
  }),
  shot('12-model-menu', {
    description: 'The model menu, by receiving company.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => putDesignThread(w, 'compare'),
    setup: async (ctx) => {
      svc(ctx).composerSeed.put('TAMを3,150億円に揃えた場合の一文を書いて')
      const { presentModelPicker } = await import('../features/presenters')
      void presentModelPicker(svc(ctx))
      await overlayShown(ctx, 'model-picker')
    },
  }),
  shot('13a-streaming-with-stop', {
    description: 'An answer still streaming, with stop.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      editPitch(w)
      putDesignThread(w, 'attached')
    },
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
    },
  }),
  shot('13b-answer-failed', {
    description: 'An answer that failed: the budget is used up.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      putDesignThread(w, 'line', {
        status: 'error',
        errorCode: 'budget_exceeded',
        content: '',
        citations: [],
      })
      const fund = w.spaces[0]?.id ?? ''
      const u = w.usage[fund]
      if (u) w.usage[fund] = { ...u, inputTokens: 1_862_000, outputTokens: 138_000 }
    },
  }),
  shot('13c-answer-stopped', {
    description: 'An answer the member stopped.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      editPitch(w)
      putDesignThread(w, 'attached', {
        status: 'error',
        errorCode: 'ai_aborted',
        streamSeq: null,
        content:
          '編集中の版では、食い違いが1か所ふえます。\n\nSAM 1,150億円[A1]は、レポートの区分にある1,400億円[2]と合いません。職員50人未満の事業所だけを数えると',
      })
    },
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
    },
  }),
  shot('14-many-tabs', {
    description: 'Forty tabs.',
    tabs: MANY_TABS,
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
      // The design draws the pocket scrolled by 99 px, its header and pinned row fixed.
      const list = document.querySelector('.pocket-scroll')
      if (list) list.scrollTop = 99
      list?.dispatchEvent(new Event('scroll'))
    },
  }),
  shot('14b-sidebar-collapsed', {
    description: 'The sidebar as a rail, the panel open.',
    tabs: MANY_TABS,
    panelOpen: true,
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
    },
    prefs: { sidebarCollapsed: true },
  }),
  shot('15a-permission-prompt', {
    description: 'A meeting page asks for the microphone.',
    // prototype FUND_MEET: the meeting page in the news tab's place.
    tabs: BROWSING.map((t) =>
      t.page === 'news'
        ? { page: 'https://meet.example.com/abc-defg', active: true }
        : { ...t, active: false },
    ),
    setup: async (ctx) => {
      ctx.engine.emit('permission.request', {
        requestId: 'rig-mic',
        tabId: activeTab(ctx),
        origin: 'https://meet.example.com',
        permission: 'microphone',
      })
      await overlayShown(ctx, 'permission')
    },
  }),
  shot('15b-downloads', {
    description: 'The downloads list with every state, over the market-size PDF.',
    tabs: activate('pdf'),
    edit: (w) => {
      w.downloads = ALL_DOWNLOADS
    },
    setup: async (ctx) => {
      svc(ctx).shortcuts.dispatch('open-downloads')
      await overlayShown(ctx, 'downloads')
    },
  }),
  shot('15c-find-in-page', {
    description: 'Find in page on the news article.',
    tabs: activate('news'),
    setup: async (ctx) => {
      svc(ctx).shortcuts.dispatch('find')
      svc(ctx).find.setText('調達')
      await waitUntil(() => svc(ctx).find.store.getState().matches > 0)
      svc(ctx).find.next()
      await new Promise((r) => setTimeout(r, 50))
    },
  }),
  shot('15d-notice', {
    description: 'The notice: a download finished.',
    tabs: activate('pitch'),
    setup: async (ctx) => {
      const running = ctx.engine.downloads.find((d) => d.state === 'progressing')
      if (!running) throw new Error('rig: no running download')
      ctx.engine.downloads = ctx.engine.downloads.map((d) =>
        d.id === running.id ? { ...d, state: 'completed', receivedBytes: d.totalBytes } : d,
      )
      ctx.engine.emit('downloads.changed', ctx.engine.downloads)
      await waitUntil(() => svc(ctx).notices.store.getState().current !== null)
    },
  }),
  shot('16a-space-switcher', {
    description: 'The Space menu.',
    tabs: activate('pitch'),
    setup: async (ctx) => {
      const { presentSpaceMenu } = await import('../features/presenters')
      void presentSpaceMenu(svc(ctx))
      await overlayShown(ctx, 'menu')
    },
  }),
  shot('16a2-create-space', {
    description: 'The create-Space dialog.',
    tabs: activate('pitch'),
    setup: async (ctx) => {
      const { presentCreateSpace } = await import('../features/presenters')
      void presentCreateSpace(svc(ctx))
      await overlayShown(ctx, 'create-space')
      // The shot: 営業 typed, 柿 chosen.
      await waitUntil(() => !!document.querySelector('[data-testid="create-space-name"]'))
      typeInto('[data-testid="create-space-name"]', '営業')
      document.querySelector<HTMLButtonElement>('[data-testid="swatch-coral"]')?.click()
      document.querySelector<HTMLInputElement>('[data-testid="create-space-name"]')?.focus()
      await new Promise((r) => setTimeout(r, 30))
    },
  }),
  shot('16b-members-and-invites', {
    description: 'Space home, members and invites, as the owner sees it, with a fresh invite link.',
    tabs: BROWSING,
    route: { name: 'space-home', section: 'members' },
    setup: async (ctx) => {
      await ctx.client.spaces.createInvite('cfo@kotonoha.example')
    },
  }),
  shot('16c-accept-invite', {
    description: 'The accept step after an invite link was opened.',
    tabs: activate('pitch'),
    edit: (w) => {
      w.invitePreview = {
        spaceName: '導入支援',
        hue: 'teal',
        memberCount: 3,
        itemCount: 12,
        invitedBy: { id: uid(990), name: '柏木 蓮', avatarUrl: null },
        expiresAt: '2026-12-09T09:00:00.000Z',
        emailRestricted: false,
      }
    },
    setup: async (ctx) => {
      ctx.engine.emit('invite.open', { token: 'invite-token-abcdefghij' })
      await overlayShown(ctx, 'invite')
    },
  }),
  shot('16d-activity', {
    description: 'Space home, activity: the audit log and the AI usage.',
    tabs: BROWSING,
    route: { name: 'space-home', section: 'activity' },
  }),
  shareThread,
  shot('17b-share-thread-ready', {
    description: 'The thread sheet with every decision made.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => {
      editPitch(w)
      putDesignThread(w, 'four')
    },
    setup: async (ctx) => {
      await svc(ctx).pageShare.checkStale(activeTab(ctx))
      const { shareThreadActions } = await import('../features/share-thread')
      void shareThreadActions(ctx.client, svc(ctx).overlay).present(ctx.world.ids.privateThread)
      await overlayShown(ctx, 'share-thread')
      await waitUntil(() => ctx.client.shareThread.store.getState().phase === 'deciding')
      ctx.client.shareThread.decide(uid(703), 'include')
      ctx.client.shareThread.decide(ctx.world.ids.attachedQuestion, 'exclude')
    },
  }),
  shot('18a-export-menu', {
    description: 'The export menu on an answer.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => putDesignThread(w, 'line'),
    setup: async (ctx) => {
      ctx.engine.google = { connected: true, email: ctx.world.me.email, configured: true }
      ctx.engine.emit('google.changed', ctx.engine.google)
      await waitUntil(() => !!ctx.client.google.store.getState().connection?.connected)
      await waitUntil(() => !!document.querySelector('.export-btn'))
      document.querySelector<HTMLButtonElement>('.export-btn')?.click()
      await overlayShown(ctx, 'menu')
    },
  }),
  shot('18b-google-not-connected', {
    description: 'Exporting to Google before Drive is connected.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => putDesignThread(w, 'line'),
    setup: async (ctx) => {
      const { presentGoogleConnect } = await import('../features/presenters')
      const { actionsAnchor } = await import('../features/answer-actions')
      await waitUntil(() => !!document.querySelector('.export-btn'))
      void presentGoogleConnect(svc(ctx), actionsAnchor(ctx.world.ids.streamingAnswer))
      await overlayShown(ctx, 'google-connect')
    },
  }),
  shot('18c-export-done', {
    description: 'The outcome block under the answer, with the document.',
    tabs: activate('pitch'),
    panelOpen: true,
    edit: (w) => putDesignThread(w, 'line'),
    setup: async (ctx) => {
      svc(ctx).askUi.setState({
        exportMessageId: ctx.world.ids.streamingAnswer,
        exportStatus: {
          state: 'done',
          target: 'google',
          url: 'https://docs.google.com/document/d/1TamLine/edit',
          notice: { key: 'export.done' },
          title: 'TAMを3,150億円に揃えた一文',
          at: '2026-11-26T05:41:00.000Z',
          recorded: true,
          email: ctx.world.me.email,
        },
      })
      await waitUntil(() => !!document.querySelector('.outcome'))
    },
  }),
  settings,
  shot('20a-sign-in', {
    description: 'Signed out: sign in.',
    tabs: BROWSING,
    signedIn: false,
    route: { name: 'sign-in' },
  }),
  shot('20b-offline-reconnecting', {
    description: 'The server cannot be reached; the client is reconnecting.',
    tabs: activate('pitch'),
    panelOpen: true,
    setup: async (ctx) => {
      ctx.server.setOffline(true)
      await waitUntil(() => svc(ctx).connection.store.getState().since !== null, 8000)
    },
  }),
  shot('20c-page-load-error', {
    description: 'A page that did not load (DNS).',
    tabs: BROWSING.map((t) =>
      t.page === 'mizunara'
        ? {
            page: 'dead',
            active: true,
            loadError: { code: -105, description: 'ERR_NAME_NOT_RESOLVED' },
          }
        : { ...t, active: false },
    ),
  }),
  shot('20d-tab-crashed', {
    description: 'The page process ended (a page only on this Mac).',
    tabs: BROWSING.flatMap((t) =>
      t.page === 'notion'
        ? [
            { ...t, active: false },
            { page: 'dilution', active: true, crashed: true },
          ]
        : [{ ...t, active: false }],
    ),
  }),
  itemDetail,
  shot('22-new-tab', {
    description: 'A new tab.',
    tabs: [...BROWSING.map((t) => ({ ...t, active: false })), { page: '', active: true }],
  }),
  dark('23-dark-17-share-thread-confirm', shareThread),
  dark('23-dark-19-settings', settings),
  dark('23-dark-21-item-detail', itemDetail),
]

/** English renderings (no shot exists: DESIGN.md 15 lists them as not drawn). */
const english = (base: RigScreen, name: string): RigScreen => ({
  ...base,
  name,
  shot: undefined,
  description: `${base.description} In English.`,
  edit: (w) => {
    base.edit?.(w)
    w.settings.locale = 'en'
  },
})
const byName = (n: string) => DESIGN_SCREENS.find((x) => x.name === n) as RigScreen
export const ENGLISH_SCREENS: RigScreen[] = [
  english(byName('19-settings'), 'en/settings'),
  english(byName('16b-members-and-invites'), 'en/members'),
  english(byName('20a-sign-in'), 'en/sign-in'),
  english(byName('06-first-run'), 'en/first-run'),
  english(byName('16c-accept-invite'), 'en/accept-invite'),
  english(byName('16a-space-switcher'), 'en/space-menu'),
]

export const RIG_SCREENS_ALL: RigScreen[] = [...RIG_SCREENS, ...DESIGN_SCREENS, ...ENGLISH_SCREENS]

export function rigScreen(name: string): RigScreen | null {
  return RIG_SCREENS_ALL.find((s) => s.name === name) ?? null
}
