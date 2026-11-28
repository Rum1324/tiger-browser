// @vitest-environment jsdom
import type { Download } from '@tiger/shared'
import { afterEach, describe, expect, it } from 'vitest'
import { runPaletteChoice } from '../../../src/renderer/src/app/commands'
import { pendingConsent } from '../../../src/renderer/src/features/attach'
import { useItemDetail } from '../../../src/renderer/src/features/item'
import { changedLines } from '../../../src/renderer/src/features/line-diff'
import { isGoogleEditor } from '../../../src/renderer/src/features/page-share'
import { matchItems, paletteRows } from '../../../src/renderer/src/features/palette'
import { sharedPageMenuItems } from '../../../src/renderer/src/features/presenters'
import { receivingCompanies } from '../../../src/renderer/src/features/share'
import { presentUnshare } from '../../../src/renderer/src/features/unshare'
import { translator } from '../../../src/renderer/src/i18n'
import { pages, uid } from '../../../src/renderer/src/testing/fixtures'
import {
  downloadIcon,
  downloadMeta,
  formatSize,
} from '../../../src/renderer/src/ui/overlay/DownloadsPopover'
import { ringFor } from '../../../src/renderer/src/ui/stage/PageCard'
import { guestSurface, makeWorld, renderHook, settle, type World, waitFor } from './world'

const t = translator('ja')
let w: World
afterEach(() => w?.dispose())

describe('changed lines of an update (DESIGN.md 2.6, 03b)', () => {
  it('marks edited lines and pairs each with the line it replaced', () => {
    const prev = ['# a', '', 'TAM 4,800', 'SAM 1,400', 'growth 18%', 'end']
    const next = ['# a', '', 'TAM 4,800', 'SAM 1,150', 'growth 18% (pipeline)', 'end']
    expect(changedLines(next, prev)).toEqual([
      { line: 4, was: 'SAM 1,400' },
      { line: 5, was: 'growth 18%' },
    ])
  })
  it('an added line has nothing above it; identical texts have no marks', () => {
    expect(changedLines(['a', 'new', 'b'], ['a', 'b'])).toEqual([{ line: 2, was: null }])
    expect(changedLines(['a', 'b'], ['a', 'b'])).toEqual([])
  })
})

describe('the menu behind 「共有中」 (10.5, 15.2 item 9)', () => {
  it('fresh: view, ledger, check with when it was checked; unshare only for the sharer or an owner', () => {
    const ids = (o: Parameters<typeof sharedPageMenuItems>[1]) =>
      sharedPageMenuItems(t, o).map((i) => i.id)
    expect(ids({ stale: false, canUnshare: true, checkedMinutesAgo: 3 })).toEqual([
      'open-item',
      'ledger',
      'check',
      'unshare',
    ])
    expect(ids({ stale: false, canUnshare: false, checkedMinutesAgo: null })).not.toContain(
      'unshare',
    )
    const check = sharedPageMenuItems(t, {
      stale: false,
      canUnshare: false,
      checkedMinutesAgo: 3,
    }).find((i) => i.id === 'check')
    expect(check?.detail).toBe('最終確認3分前')
  })
  it('stale: starts with 新しい版を共有…', () => {
    const items = sharedPageMenuItems(t, { stale: true, canUnshare: true, checkedMinutesAgo: 0 })
    expect(items[0]).toMatchObject({ id: 'share-version', label: '新しい版を共有…' })
    expect(items.find((i) => i.id === 'check')?.detail).toBe('最終確認たった今')
  })
})

describe('page state helpers', () => {
  it('Google Docs, Sheets and Slides are checked only on request (15.2 item 9)', () => {
    expect(isGoogleEditor(pages.pitch.url)).toBe(true)
    expect(isGoogleEditor(pages.dilution.url)).toBe(true)
    expect(isGoogleEditor(pages.news.url)).toBe(false)
  })
  it('just shared closes the ring (03c)', () => {
    expect(ringFor({ name: 'page' }, { state: 'just-shared' })).toBe('closed')
  })
  it('the share sheet names only companies with a key on this server', () => {
    expect(
      receivingCompanies([
        {
          provider: 'anthropic',
          id: 'a',
          label: 'A',
          tier: 'best',
          contextWindow: 1,
          available: true,
        },
        {
          provider: 'openai',
          id: 'o',
          label: 'O',
          tier: 'best',
          contextWindow: 1,
          available: true,
        },
        {
          provider: 'google',
          id: 'g',
          label: 'G',
          tier: 'best',
          contextWindow: 1,
          available: false,
        },
        {
          provider: 'anthropic',
          id: 'b',
          label: 'B',
          tier: 'fast',
          contextWindow: 1,
          available: true,
        },
      ]),
    ).toEqual(['Anthropic', 'OpenAI'])
  })
})

describe('downloads list (11.2)', () => {
  const d = (patch: Partial<Download>): Download => ({
    id: 'd',
    url: 'https://drive.google.com/file/x',
    filename: 'a.pdf',
    savePath: null,
    state: 'completed',
    receivedBytes: 48_000,
    totalBytes: 48_000,
    startedAt: '2026-11-26T05:22:00.000Z',
    ...patch,
  })
  it('sizes, glyphs and second lines by state', () => {
    expect(formatSize(48_000)).toBe('48 KB')
    expect(formatSize(18_600_000)).toBe('18.6 MB')
    expect(downloadIcon('x.xlsx')).toBe('grid')
    expect(downloadIcon('x.zip')).toBe('folder')
    expect(downloadIcon('x.docx')).toBe('doc')
    const when = () => '14:22'
    expect(downloadMeta(d({}), t, when)).toEqual(['48 KB', '14:22', 'drive.google.com'])
    expect(
      downloadMeta(
        d({ state: 'progressing', receivedBytes: 4_200_000, totalBytes: 18_600_000 }),
        t,
        when,
      ),
    ).toEqual(['ダウンロード中', '4.2 / 18.6 MB', 'drive.google.com'])
    expect(downloadMeta(d({ state: 'interrupted' }), t, when)[0]).toBe('中断されました')
  })
})

describe('the palette never sends (15.1 item 1)', () => {
  const items = [
    {
      id: 'i1',
      title: '国内介護ソフト市場規模 2026.pdf',
      sourceType: 'pdf' as const,
      by: '森',
      version: 1,
      updatedAt: '2026-11-23T00:02:00.000Z',
    },
    {
      id: 'i2',
      title: '採用計画',
      sourceType: 'notion' as const,
      by: '柏木',
      version: 4,
      updatedAt: '2026-11-23T00:02:00.000Z',
    },
  ]
  it('matches shared items by title and ends with 「スペースに聞く」', () => {
    expect(matchItems('市場', items).map((i) => i.id)).toEqual(['i1'])
    const rows = paletteRows('市場', [], [], () => '', { items, canAsk: true })
    expect(rows.map((r) => r.kind)).toEqual(['item', 'ask'])
    expect(
      paletteRows('市場', [], [], () => '', { items, canAsk: false }).map((r) => r.kind),
    ).toEqual(['item'])
  })
  it('choosing ask opens the panel with the text in the composer; nothing is posted', async () => {
    w = await makeWorld({ tabs: [{ page: 'news', active: true }] })
    runPaletteChoice(w.services, { kind: 'ask', text: '市場の数字は？' })
    expect(w.services.layout.store.getState().panelOpen).toBe(true)
    expect(w.services.composerSeed.take()).toBe('市場の数字は？')
    expect(w.services.composerSeed.take()).toBe(null)
    expect(w.server.requests.some((r) => r.route === 'postMessage')).toBe(false)
  })
})

describe('unshare (11)', () => {
  it('opens the dialog about the item; nothing is deleted before confirm', async () => {
    w = await makeWorld({ tabs: [{ page: 'pitch', active: true }] })
    const done = presentUnshare(w.client, w.services.overlay, uid(201))
    const s = await guestSurface(w, 'unshare')
    expect(s.props).toMatchObject({ title: pages.pitch.title, versionCount: 2, busy: false })
    expect(w.server.requests.some((r) => r.route === 'unshareItem')).toBe(false)
    w.guest.shown(s.id)
    w.guest.emit(s.id, { type: 'confirm' })
    expect(await done).toBe(true)
    expect(w.server.requests.some((r) => r.route === 'unshareItem')).toBe(true)
  })
  it('cancel deletes nothing', async () => {
    w = await makeWorld({ tabs: [{ page: 'pitch', active: true }] })
    const done = presentUnshare(w.client, w.services.overlay, uid(201))
    const s = await guestSurface(w, 'unshare')
    w.guest.shown(s.id)
    w.guest.emit(s.id, { type: 'cancel' })
    expect(await done).toBe(false)
    expect(w.server.requests.some((r) => r.route === 'unshareItem')).toBe(false)
  })
})

describe('item detail (21)', () => {
  it('shows the ledger row at once, then the stored text and the versions, newest first', async () => {
    w = await makeWorld({ tabs: [{ page: 'pitch', active: true }] })
    const h = renderHook(w.services, () => useItemDetail(uid(202)))
    expect(h.result.current.item?.title).toBe(pages.slack.title)
    await waitFor(() => h.result.current.load === 'ready', 'detail')
    expect(h.result.current.detail?.markdown).toBe(pages.slack.markdown)
    expect(h.result.current.versions.map((v) => v.number)).toEqual([5, 4, 3, 2, 1])
    await settle(() => h.result.current.openPage())
    expect(w.engine.callsOf('tabs.create').at(-1)).toMatchObject({ input: pages.slack.url })
  })
})

describe('attachment consent follows the company (15.1 item 2)', () => {
  it('a model of another company puts the page back to unconfirmed and asks again', async () => {
    w = await makeWorld({
      tabs: [{ page: 'news', active: true }],
      edit: (world) => {
        for (const m of world.models.models) if (m.provider === 'openai') m.available = true
      },
    })
    const off = (await import('../../../src/renderer/src/features/attach')).bindAttachReconfirm(
      w.client,
      w.services.overlay,
    )
    const thread = await w.client.threads.ensurePrivateThread()
    if (!thread) throw new Error('no private thread')
    await w.client.threads.beginAttach(thread.id, w.engine.state.activeTabId as string)
    expect(w.client.threads.confirmAttach()).toBe(true)
    expect(pendingConsent(w.client, thread.id)).toHaveLength(0)
    const openai = w.client.models.store.getState().models.find((m) => m.provider === 'openai')
    if (!openai) throw new Error('no OpenAI model in the fixtures')
    await settle(() => w.client.models.select({ provider: 'openai', id: openai.id }))
    expect(pendingConsent(w.client, thread.id)).toHaveLength(1)
    const s = await guestSurface(w, 'attach')
    expect(s.props).toMatchObject({ mode: 'reconfirm', company: 'OpenAI' })
    w.guest.shown(s.id)
    w.guest.emit(s.id, { type: 'confirm' })
    await waitFor(() => pendingConsent(w.client, thread.id).length === 0, 'confirmed again')
    expect(w.client.threads.store.getState().drafts[thread.id]).toHaveLength(1)
    off()
  })
})
