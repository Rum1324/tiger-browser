import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { canonicalUrl } from '@tiger/shared'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FakeGoogle } from '../fake-google'
import { launch, removeDir, type TigerApp, tempDir, waitFor, waitForTab } from './app'
import type { LoggedRequest } from './server-process.mts'

/**
 * The MVP flow, by hand, in the real app and through the designed UI: Google sign-in (a strict fake
 * Google; the server accepts its tokens), the first Space, sharing through the preview sheet, asking
 * @Tiger in the Space thread, a cited answer, attaching a page to a private question, sharing that
 * thread, unsharing, and invite links. Against a real server process (tiger_test, mock provider,
 * hash embedder) and a local fixture site. The server's request log (a recording proxy in front of
 * it) is then checked for what left the machine. Sheets and dialogs are in the overlay view.
 */

const APP_DIR = join(__dirname, '../..')

// Public-looking names for the fixture site: loopback hosts are never capturable.
const NEWS = 'news.tiger-e2e.jp'
const MEMO = 'memo.tiger-e2e.jp'
const SECRET = 'naisho.tiger-e2e.jp'

const ARTICLE_TITLE = '春の新製品発表について'
const ARTICLE_PARAS = [
  '株式会社タイガーは本日、チーム向けの新しいブラウザを四月に発売すると発表しました。',
  '新製品は、メンバーが明示的に共有したページだけを、チームの共有コンテキストとして扱います。',
  '価格は一人あたり月額千二百円で、最初の三十日間は無料で試すことができます。',
  '発表会では、銀行やメールのページは決して共有されない仕組みも紹介されました。',
]
const MEMO_TITLE = '個人メモ:価格の検討'
const MEMO_PARAS = [
  'これは自分だけの下書きで、スペースには共有しない内容です。',
  '競合製品の価格は月額千五百円前後で、こちらの方が少し安い設定になっています。',
  '来週の会議までに、法人向けの割引案を三つ用意しておく必要があります。',
]
const SECRET_TITLE = '誰にも見せないページ'
const SECRET_PARA =
  'この秘密のページの内容と住所は、どこにも送られてはいけません。合言葉はうぐいす餅です。'

const page = (title: string, paras: string[]) =>
  `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${title}</title></head><body>
   <header><nav><a href="/">トップ</a> <a href="/about">会社概要</a></nav></header>
   <main><article><h1>${title}</h1>${paras.map((p) => `<p>${p}</p>`).join('\n')}</article></main>
   <footer>Copyright フッター</footer></body></html>`

let fixture: Server
let fixturePort = 0
let serverProc: ChildProcess
let proxyUrl = ''
let directUrl = ''
let t: TigerApp
let dir: string
let logFile = ''
let google: FakeGoogle
const HANAKO = `hanako.${Date.now()}@example.co.jp`

const url = (host: string, path: string) => `http://${host}:${fixturePort}${path}`
const ARTICLE_URL = () => url(NEWS, '/kiji/haru?ref=top')
const MEMO_URL = () => url(MEMO, '/memo/kakaku')
const SECRET_URL = () => url(SECRET, '/himitsu/page?user=tanaka')

beforeAll(async () => {
  fixture = createServer((req, res) => {
    const path = (req.url ?? '').split('?')[0]
    const body =
      path === '/kiji/haru'
        ? page(ARTICLE_TITLE, ARTICLE_PARAS)
        : path === '/memo/kakaku'
          ? page(MEMO_TITLE, MEMO_PARAS)
          : path === '/himitsu/page'
            ? page(SECRET_TITLE, [SECRET_PARA, SECRET_PARA])
            : path === '/link'
              ? `<!doctype html><html><head><meta charset="utf-8"><title>招待リンク</title></head><body><a id="go" href="${new URL(req.url ?? '', 'http://x').searchParams.get('to') ?? ''}">参加する</a></body></html>`
              : null
    if (!body) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body)
  })
  await new Promise<void>((r) => fixture.listen(0, '127.0.0.1', r))
  fixturePort = (fixture.address() as AddressInfo).port

  dir = tempDir('mvp')
  logFile = join(dir, 'requests.jsonl')
  google = await new FakeGoogle({ email: HANAKO }).start()
  serverProc = spawn(join(APP_DIR, 'node_modules/.bin/tsx'), ['test/e2e/server-process.mts'], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      TIGER_E2E_REQUEST_LOG: logFile,
      TIGER_E2E_GOOGLE_AUD: google.clientId,
      TIGER_E2E_GOOGLE_NAME: '花子',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const ready = await new Promise<{ proxyUrl: string; directUrl: string }>((resolve, reject) => {
    let out = ''
    const timer = setTimeout(() => reject(new Error('server process did not start')), 45_000)
    serverProc.stdout?.on('data', (c: Buffer) => {
      out += c.toString()
      const line = out.split('\n').find((l) => l.startsWith('{'))
      if (line) {
        clearTimeout(timer)
        resolve(JSON.parse(line))
      }
    })
    serverProc.on('exit', (code) => reject(new Error(`server process exited with ${code}`)))
  })
  proxyUrl = ready.proxyUrl
  directUrl = ready.directUrl

  t = await launch({
    userDataDir: join(dir, 'profile'),
    args: [
      `--host-resolver-rules=MAP ${NEWS} 127.0.0.1, MAP ${MEMO} 127.0.0.1, MAP ${SECRET} 127.0.0.1`,
    ],
    env: { TIGER_SERVER_URL: proxyUrl, ...google.env() },
  })
}, 90_000)

afterAll(async () => {
  await t?.close()
  if (serverProc && serverProc.exitCode === null) {
    const exited = new Promise((r) => serverProc.once('exit', r))
    serverProc.kill('SIGTERM')
    await Promise.race([exited, new Promise((r) => setTimeout(r, 15_000))])
  }
  await new Promise((r) => fixture?.close(r))
  await google?.close()
  removeDir(dir)
})

const sel = (id: string) => `[data-testid="${id}"]`

/** The overlay view (sheets, dialogs, menus): its own page, found by its URL. */
async function overlayPage(): Promise<Page> {
  return waitFor(
    () => t.app.windows().find((p) => p.url().endsWith('#overlay')),
    10_000,
    'overlay view',
  )
}

async function openTab(href: string, title: string) {
  const tab = await t.invoke('tabs.create', { input: href })
  return waitForTab(t, tab.id, (x) => x.title === title && !x.isLoading, `load ${href}`)
}

/** Show a tab as a member does: its row in the sidebar (which also leaves Space home). */
async function showTab(tabId: string) {
  await t.ui.click(`${sel('tab-row')}[data-tab-id="${tabId}"] button >> nth=0`)
  await waitFor(async () => (await t.tabsState()).activeTabId === tabId, 10_000, 'tab shown')
}

/** The page state the capsule draws (DESIGN.md 2.2): local, fresh, just-shared, … */
async function pageState(): Promise<string | null> {
  return t.ui.getAttribute(sel('page-state'), 'data-state').catch(() => null)
}

/** The exact Markdown a sheet's box shows, line by line (an empty line is drawn as a no-break space). */
async function sheetMarkdown(overlay: Page, id: string): Promise<string> {
  return overlay.$$eval(`${sel(id)} .md-line:not(.md-line--old) .md-text`, (els) =>
    els.map((e) => (e.textContent === ' ' ? '' : (e.textContent ?? ''))).join('\n'),
  )
}

function readLog(): LoggedRequest[] {
  if (!existsSync(logFile)) return []
  return readFileSync(logFile, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as LoggedRequest)
}

/** Every way a URL could appear in a request line, a JSON body or a socket frame. */
function urlForms(u: string): string[] {
  const parsed = new URL(u)
  return [
    u,
    canonicalUrl(u),
    encodeURIComponent(u),
    encodeURIComponent(canonicalUrl(u)),
    `${parsed.host}${parsed.pathname}`,
    parsed.host,
  ]
}
const carriesUrl = (r: LoggedRequest, u: string) =>
  urlForms(u).some((f) => r.url.includes(f) || r.body.includes(f))
const carriesText = (r: LoggedRequest, text: string) => {
  // JSON bodies may escape non-ASCII; compare on the decoded form too.
  const escaped = JSON.stringify(text).slice(1, -1)
  return r.body.includes(text) || r.body.includes(escaped)
}

async function api<T>(path: string): Promise<T> {
  const token = await t.invoke('auth.getToken')
  const res = await fetch(`${directUrl}${path}`, { headers: { authorization: `Bearer ${token}` } })
  return (await res.json()) as T
}

const ANSWER = '[data-testid="message"][data-role="assistant"]'
const DONE = `${ANSWER}[data-phase="complete"]`

describe('MVP flow in the real app, through the designed UI', () => {
  let itemId = ''
  let spaceId = ''
  let previewMarkdown = ''
  let articleTabId = ''
  let memoTabId = ''
  let overlay: Page

  it('signs in with Google and creates the first Space (20a, 06)', async () => {
    // The primary market's language, whatever the test machine's locale is.
    await t.invoke('settings.update', { locale: 'ja' })
    // First run, signed out: the sign-in card with its one button.
    await t.ui.locator(sel('surface-sign-in')).waitFor({ timeout: 20_000 })
    await waitFor(
      async () => (await t.ui.textContent(sel('surface-sign-in')))?.includes('Tigerにサインイン'),
      10_000,
      'Japanese sign-in card',
    )
    await t.ui.click(sel('sign-in-google'))
    // Signed in, no Space yet: create the first one.
    await t.ui.locator(sel('surface-first-run')).waitFor({ timeout: 20_000 })
    await t.ui.fill(sel('first-run-name'), '新製品リサーチ')
    await t.ui.click(sel('swatch-teal'))
    await t.ui.click(sel('first-run-create'))
    await t.ui.locator(sel('surface-first-run')).waitFor({ state: 'detached', timeout: 15_000 })
    await waitFor(
      async () => (await t.ui.textContent(sel('space-header')))?.includes('新製品リサーチ'),
      10_000,
      'the window is the new Space',
    )
    const spaces = await api<{ id: string; name: string; hue: string }[]>('/v1/spaces')
    expect(spaces.map((x) => [x.name, x.hue])).toEqual([['新製品リサーチ', 'teal']])
    spaceId = spaces[0]?.id ?? ''
    const me = await api<{ user: { email: string; name: string } }>('/v1/me')
    expect(me.user).toMatchObject({ email: HANAKO, name: '花子' })
    expect(await t.ui.getAttribute('[data-region="window"]', 'data-space')).toBe('teal')
    overlay = await overlayPage()
  })

  it('a Japanese article opens as not shared; a secret page is open in another tab', async () => {
    await openTab(SECRET_URL(), SECRET_TITLE)
    memoTabId = (await openTab(MEMO_URL(), MEMO_TITLE)).id
    const article = await openTab(ARTICLE_URL(), ARTICLE_TITLE)
    articleTabId = article.id
    expect(article.capture.allowed).toBe(true)
    await waitFor(async () => (await pageState()) === 'local', 10_000, 'not shared')
  })

  it('shares through the preview sheet, and the server stores exactly what the sheet showed (03)', async () => {
    await t.ui.click(sel('share-begin'))
    await overlay.locator(sel('share-preview-markdown')).waitFor({ timeout: 15_000 })
    previewMarkdown = await sheetMarkdown(overlay, 'share-preview-markdown')
    for (const p of ARTICLE_PARAS) expect(previewMarkdown).toContain(p)
    // Nothing has been sent yet.
    expect(readLog().filter((r) => carriesText(r, ARTICLE_PARAS[0] as string))).toEqual([])

    await overlay.click(sel('share-confirm'))
    await overlay.locator(sel('share-sheet')).waitFor({ state: 'detached', timeout: 15_000 })
    await waitFor(
      async () => ['fresh', 'just-shared'].includes((await pageState()) ?? ''),
      10_000,
      'shared',
    )
    itemId = await waitFor(
      () => t.ui.getAttribute(sel('shelf-item'), 'data-item-id'),
      10_000,
      'the item on the shelf',
    )
    const detail = await api<{ markdown: string; url: string; title: string }>(
      `/v1/items/${itemId}`,
    )
    expect(detail.markdown).toBe(previewMarkdown)
    expect(detail.url).toBe(ARTICLE_URL())
    expect(detail.title).toBe(ARTICLE_TITLE)
    await waitFor(
      async () => (await t.ui.textContent(sel('page-state')))?.includes('花子'),
      10_000,
      'byline names the sharer',
    )
  })

  it('asks @Tiger in the Space thread and watches the streamed answer cite the shared item (04)', async () => {
    await t.ui.click(sel('space-header'))
    await t.ui.locator(sel('surface-space-home')).waitFor()
    // Record the answer's text every time the DOM changes while it streams.
    await t.ui.evaluate(() => {
      const w = window as unknown as { __stream: string[] }
      w.__stream = []
      new MutationObserver(() => {
        const m = document.querySelector(
          '[data-testid="message"][data-role="assistant"][data-phase="streaming"] [data-testid="message-text"]',
        )
        const text = m?.textContent
        if (text && w.__stream.at(-1) !== text) w.__stream.push(text)
      }).observe(document.body, { subtree: true, childList: true, characterData: true })
    })
    const home = sel('surface-space-home')
    expect(await t.ui.locator(`${home} ${sel('model-button')}`).count()).toBe(1)
    await t.ui.fill(`${home} ${sel('question')}`, '@Tiger 新製品の価格と発売時期は?')
    await t.ui.click(`${home} ${sel('ask')}`)
    await t.ui.waitForSelector(`${home} ${DONE}`, { timeout: 30_000 })
    const streamed = await t.ui.evaluate(
      () => (window as unknown as { __stream: string[] }).__stream,
    )
    expect(streamed.length).toBeGreaterThan(2)
    const final = (await t.ui.textContent(`${home} ${DONE} ${sel('message-text')}`)) ?? ''
    expect(final.length).toBeGreaterThanOrEqual((streamed.at(-1) ?? '').length - 2)
    const cite = `${home} ${DONE} ${sel('citation')}[data-item-id="${itemId}"]`
    expect(await t.ui.getAttribute(cite, 'data-available')).toBe('true')
    expect(await t.ui.textContent(cite)).toContain(ARTICLE_TITLE)
    expect(await t.ui.textContent(`${home} [data-testid="message"][data-role="user"]`)).toContain(
      '新製品の価格と発売時期は?',
    )
  })

  it('attaches the memo page to one private question through the attach sheet (09, 09b)', async () => {
    await showTab(memoTabId)
    await waitFor(async () => (await pageState()) === 'local', 10_000, 'memo tab not shared')
    await t.ui.click(sel('ask-toggle'))
    await t.ui.locator(sel('panel')).waitFor()
    if (!(await t.ui.locator(sel('attach-begin')).isVisible()))
      await t.ui.click(`${sel('ledger-fold')} >> nth=0`)
    await t.ui.click(sel('attach-begin'))
    await overlay.locator(sel('attach-preview-markdown')).waitFor({ timeout: 15_000 })
    const attachPreview = await sheetMarkdown(overlay, 'attach-preview-markdown')
    for (const p of MEMO_PARAS) expect(attachPreview).toContain(p)
    expect(readLog().filter((r) => carriesText(r, MEMO_PARAS[0] as string))).toEqual([])
    await overlay.click(sel('attach-confirm'))
    await t.ui.waitForSelector(sel('attachment-draft'), { timeout: 10_000 })
    const panel = sel('panel')
    await t.ui.fill(`${panel} ${sel('question')}`, 'このメモを三行でまとめて')
    await t.ui.click(`${panel} ${sel('ask')}`)
    await t.ui.waitForSelector(`${panel} ${DONE}`, { timeout: 30_000 })
    // The question names the page it carried; the chip is gone from the composer.
    expect(await t.ui.textContent(`${panel} [data-testid="message"][data-role="user"]`)).toContain(
      MEMO_TITLE,
    )
    expect(await t.ui.$$(sel('attachment-draft'))).toHaveLength(0)
  })

  it('shares the private thread to the Space: the attached question is decided, the page never leaves (17)', async () => {
    const panel = sel('panel')
    const shareRequests = () =>
      readLog().filter((r) => r.method === 'POST' && r.url.endsWith('/share'))
    await t.ui.fill(`${panel} ${sel('question')}`, '発売時期について一般的な注意点は?')
    await t.ui.click(`${panel} ${sel('ask')}`)
    await waitFor(async () => (await t.ui.$$(`${panel} ${DONE}`)).length === 2, 30_000, 'answer')
    const texts = () =>
      t.ui.$$eval(`${panel} ${sel('message-text')}`, (els) => els.map((e) => e.textContent))
    const privateBefore = await texts()
    const sharesBefore = shareRequests().length

    await t.ui.click(sel('share-thread-begin'))
    const dialog = sel('share-thread-dialog')
    await overlay.locator(dialog).waitFor({ timeout: 15_000 })
    const attached = `${sel('share-thread-question')}[data-attached="true"]`
    await overlay.locator(attached).waitFor({ timeout: 10_000 })
    expect(await overlay.locator(attached).count()).toBe(1)
    const attachedId = await overlay.getAttribute(attached, 'data-message-id')
    expect(await overlay.textContent(attached)).toContain('このメモを三行でまとめて')
    // Undecided: confirm is off and nothing was sent.
    expect(await overlay.isDisabled(sel('share-thread-confirm'))).toBe(true)
    expect(shareRequests()).toHaveLength(sharesBefore)

    await overlay.locator(attached).getByRole('radio').nth(1).click()
    await waitFor(
      async () => (await overlay.getAttribute(attached, 'data-decision')) === 'out',
      5_000,
      'left out',
    )
    expect(await overlay.isDisabled(sel('share-thread-confirm'))).toBe(false)
    await overlay.click(sel('share-thread-confirm'))
    await waitFor(() => shareRequests().length === sharesBefore + 1, 15_000, 'thread shared')
    await overlay.locator(dialog).waitFor({ state: 'detached', timeout: 15_000 })

    // The request carried only the decisions (message ids), never page content or a URL.
    const sent = shareRequests().at(-1)
    expect(JSON.parse(sent?.body ?? '{}')).toEqual({
      includeAttachedMessageIds: [],
      excludeMessageIds: [attachedId],
    })
    // The private thread is unchanged.
    expect(await texts()).toEqual(privateBefore)

    // The new Space thread holds only the plain exchange, without the memo question or any page.
    const threads = await api<{ id: string; visibility: string }[]>(
      `/v1/spaces/${spaceId}/threads`,
    )
    const copies = threads.filter((x) => x.visibility === 'space')
    const copied = (
      await Promise.all(
        copies.map((c) =>
          api<{ role: string; content: string; attachments: unknown[] }[]>(
            `/v1/threads/${c.id}/messages`,
          ),
        ),
      )
    ).find((m) => m[0]?.content === '発売時期について一般的な注意点は?')
    if (!copied) throw new Error('no Space thread holds the shared exchange')
    expect(copied.map((m) => m.role)).toEqual(['user', 'assistant'])
    const body = JSON.stringify(copied)
    expect(body).not.toContain('このメモを三行でまとめて')
    expect(body).not.toContain(MEMO_TITLE)
    for (const p of MEMO_PARAS) expect(body).not.toContain(p)
    for (const f of urlForms(MEMO_URL())) expect(body).not.toContain(f)
    expect(copied.every((m) => m.attachments.length === 0)).toBe(true)
    await t.ui.click(sel('panel-close'))
  })

  it('unshares from the item page (21, 11): the tab returns to not shared and the citation is marked unshared', async () => {
    await showTab(articleTabId)
    await waitFor(async () => (await pageState()) === 'fresh', 10_000, 'article tab shared')
    await t.ui.click(`${sel('shelf-item')}[data-item-id="${itemId}"]`)
    await t.ui.locator(sel('item-detail')).waitFor()
    await t.ui.click(sel('item-unshare'))
    await overlay.locator(sel('unshare-confirm')).waitFor({ timeout: 10_000 })
    await overlay.click(sel('unshare-confirm'))
    await waitFor(async () => (await t.ui.$$(sel('shelf-item'))).length === 0, 10_000, 'off shelf')
    await showTab(articleTabId)
    await waitFor(async () => (await pageState()) === 'local', 10_000, 'not shared again')
    await t.ui.click(sel('space-header'))
    await t.ui.locator(sel('surface-space-home')).waitFor()
    // The thread with the cited answer (the first Space thread) is the one Space home opens or lists.
    const threads = await api<{ id: string; visibility: string; createdAt: string }[]>(
      `/v1/spaces/${spaceId}/threads`,
    )
    const asked = threads
      .filter((x) => x.visibility === 'space')
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))[0]
    const cite = `${sel('citation')}[data-item-id="${itemId}"]`
    if (!(await t.ui.locator(cite).count()) && asked) {
      await t.ui.locator('[data-overlay-anchor="home-threads"] button').click()
      await overlay.locator('[role="menu"]').waitFor()
      await overlay.locator('[role="menuitemradio"]').last().click()
    }
    await waitFor(
      async () => (await t.ui.getAttribute(cite, 'data-available')) === 'false',
      10_000,
      'citation unavailable',
    )
    await showTab(articleTabId)
  })

  it('an invite link is handed to the UI instead of being loaded; the accept dialog shows the preview (16c)', async () => {
    // Another member, straight to the server: a Space and an invite link for it.
    const post = async (path: string, body: unknown, token?: string) => {
      const res = await fetch(`${directUrl}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      })
      return (await res.json()) as Record<string, unknown>
    }
    const other = (await post('/v1/auth/dev', {
      email: `taro.${Date.now()}@example.co.jp`,
      name: '太郎',
    })) as { token: string }
    const space = (await post('/v1/spaces', { name: '太郎のスペース' }, other.token)) as {
      id: string
    }
    const invite = (await post(`/v1/spaces/${space.id}/invites`, {}, other.token)) as {
      url: string
      token: string
    }
    expect(invite.url.startsWith(`${proxyUrl}/invite#`)).toBe(true)
    const dialog = sel('invite-dialog')

    // Typed into the address field of the current tab.
    const before = readLog().length
    const tab = (await t.tabsState()).tabs.find((x) => x.id === articleTabId)
    await t.invoke('tabs.navigate', { tabId: articleTabId, input: invite.url })
    await overlay.locator(dialog).waitFor({ timeout: 10_000 })
    // The preview names the Space and who invited before anything is joined.
    await waitFor(
      async () => (await overlay.textContent(dialog))?.includes('太郎のスペース'),
      10_000,
      'preview',
    )
    expect(await overlay.textContent(dialog)).toContain('太郎が招待')
    await overlay.click(sel('invite-dismiss'))
    await overlay.locator(dialog).waitFor({ state: 'detached' })
    expect((await t.tabsState()).tabs.find((x) => x.id === articleTabId)?.url).toBe(tab?.url)

    // Clicked as a link on a page: the navigation is cancelled, the dialog offers to join.
    const linkTab = await openTab(
      url(MEMO, `/link?to=${encodeURIComponent(invite.url)}`),
      '招待リンク',
    )
    const linkPage = await t.tabPage((u) => u.includes('/link?to='))
    // A real click in the page (Playwright's own click would wait for the cancelled navigation).
    await linkPage.evaluate(() => (document.getElementById('go') as HTMLAnchorElement).click())
    await overlay.locator(dialog).waitFor({ timeout: 10_000 })
    await new Promise((r) => setTimeout(r, 300))
    expect((await t.tabsState()).tabs.find((x) => x.id === linkTab.id)?.url).toContain('/link?to=')
    // Nothing was requested from the server for the link itself (the preview is an API call).
    expect(
      readLog()
        .slice(before)
        .some((r) => r.url.startsWith('/invite')),
    ).toBe(false)
    await waitFor(() => overlay.isEnabled(sel('invite-accept')), 10_000, 'preview loaded')
    await overlay.click(sel('invite-accept'))
    await overlay.locator(dialog).waitFor({ state: 'detached', timeout: 10_000 })
    // Accepting switches the window to the Space.
    await waitFor(
      async () => (await t.ui.textContent(sel('space-header')))?.includes('太郎のスペース'),
      10_000,
      'joined the other Space',
    )
    await t.invoke('tabs.close', { tabId: linkTab.id })
    expect(invite.token.length).toBeGreaterThan(10)
  })

  it('the server request log shows page content only in the share and the attachment, and never an unshared tab URL', async () => {
    const log = readLog()
    expect(log.length).toBeGreaterThan(10)
    expect(log.some((r) => r.kind === 'ws-frame')).toBe(true)

    const articleContent = log.filter((r) => ARTICLE_PARAS.some((p) => carriesText(r, p)))
    expect(articleContent.map((r) => `${r.method} ${r.url}`)).toEqual([
      `POST /v1/spaces/${spaceId}/items`,
    ])
    const memoContent = log.filter((r) => MEMO_PARAS.some((p) => carriesText(r, p)))
    expect(memoContent).toHaveLength(1)
    expect(memoContent[0]?.method).toBe('POST')
    expect(memoContent[0]?.url).toMatch(/^\/v1\/threads\/[^/]+\/messages$/)
    expect(JSON.parse(memoContent[0]?.body ?? '{}').attachments[0].url).toBe(MEMO_URL())

    // The shared and attached URLs left only with their explicit action; the secret tab never did.
    expect(log.filter((r) => carriesUrl(r, ARTICLE_URL()))).toEqual(articleContent)
    expect(log.filter((r) => carriesUrl(r, MEMO_URL()))).toEqual(memoContent)
    expect(log.filter((r) => carriesUrl(r, SECRET_URL()) || carriesText(r, SECRET_PARA))).toEqual(
      [],
    )
    // The per-tab share state came from the local index: a bare GET, never a lookup.
    expect(
      log.some((r) => r.url === '/v1/items/index' && r.method === 'GET' && r.body === ''),
    ).toBe(true)
    expect(log.some((r) => r.url.includes('/items/lookup'))).toBe(false)
  })
})
