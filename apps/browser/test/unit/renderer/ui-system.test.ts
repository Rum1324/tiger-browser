// @vitest-environment jsdom
import { dictionaries as clientDictionaries } from '@tiger/client'
import type { Item, Space, Tab, TabsState } from '@tiger/shared'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { loadErrorFamily, loadErrorPoints } from '../../../src/renderer/src/features/page-problem'
import { sidebarView, tabMark } from '../../../src/renderer/src/features/sidebar'
import { en, ja } from '../../../src/renderer/src/i18n'
import { familyName, formatWhen, urlParts } from '../../../src/renderer/src/lib/format'
import { Check, Choice } from '../../../src/renderer/src/ui/components/Field'
import { Keys } from '../../../src/renderer/src/ui/components/Keys'
import { frameRect, ringPath } from '../../../src/renderer/src/ui/components/PageEdges'
import { Seal } from '../../../src/renderer/src/ui/components/Seal'
import { Icon } from '../../../src/renderer/src/ui/icons/Icon'
import { ICON_DATA } from '../../../src/renderer/src/ui/icons/icon-data'
import { railRows } from '../../../src/renderer/src/ui/sidebar/Rail'
import { ringFor } from '../../../src/renderer/src/ui/stage/PageCard'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function render(node: ReturnType<typeof createElement>) {
  const el = document.createElement('div')
  document.body.append(el)
  const root = createRoot(el)
  act(() => root.render(node))
  return { el, unmount: () => act(() => root.unmount()) }
}

// Kana, kanji, full-width forms: a typed ASCII space must never touch one (DESIGN.md 15.4 item 22).
const JAPANESE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/u
const spaceNextToJapanese = (s: string) =>
  [...s.matchAll(/ /g)].some((m) => {
    const i = m.index ?? 0
    return JAPANESE.test(s[i - 1] ?? '') || JAPANESE.test(s[i + 1] ?? '')
  })

describe('the Japanese dictionary (15.4 item 22)', () => {
  it('has no ASCII space next to a Japanese character, in the UI or the client messages', () => {
    const offenders = [
      ...Object.entries(ja),
      ...Object.entries(clientDictionaries.ja as Record<string, string>),
    ].filter(([, text]) => spaceNextToJapanese(text))
    expect(offenders).toEqual([])
  })

  it('gives every UI key an English text', () => {
    for (const key of Object.keys(ja)) expect(en[key as keyof typeof en], key).toBeTruthy()
  })
})

describe('format', () => {
  const now = Date.parse('2026-11-26T03:14:00.000Z') // 12:14 in Tokyo
  it('writes byline dates as today, yesterday, then month/day (local time)', () => {
    process.env.TZ = 'Asia/Tokyo'
    expect(formatWhen('2026-11-26T01:00:00.000Z', now, 'ja')).toMatch(/^今日\d\d:\d\d$/)
    expect(formatWhen('2026-11-25T09:40:00.000Z', now, 'ja')).toMatch(/^昨日\d\d:\d\d$/)
    expect(formatWhen('2026-11-20T09:00:00.000Z', now, 'ja')).toMatch(/^11\/20 \d\d:\d\d$/)
    expect(formatWhen('2026-11-26T01:00:00.000Z', now, 'en')).toMatch(/^Today /)
    expect(formatWhen('nonsense', now, 'ja')).toBe('')
  })

  it('splits a URL into subdomain, registrable domain and the rest', () => {
    expect(urlParts('https://docs.google.com/document/d/1mKx')).toEqual({
      sub: 'docs.',
      domain: 'google.com',
      rest: '/document/d/1mKx',
    })
    expect(urlParts('https://biz.tsubamebank.co.jp/account')).toEqual({
      sub: 'biz.',
      domain: 'tsubamebank.co.jp',
      rest: '/account',
    })
    expect(urlParts('https://care-keizai.jp/')).toEqual({
      sub: '',
      domain: 'care-keizai.jp',
      rest: '',
    })
    expect(urlParts('http://localhost:5173/admin')?.domain).toBe('localhost:5173')
    expect(urlParts('tiger://ui/')).toBeNull()
  })

  it('takes the family name for the sidebar', () => {
    expect(familyName('佐伯 遥')).toBe('佐伯')
    expect(familyName('Tiger')).toBe('Tiger')
  })
})

// ── The sidebar's model ─────────────────────────────────────────────────────

const space = (id: string, name: string, hue: Space['hue']): Space => ({
  id,
  name,
  hue,
  createdBy: 'u',
  createdAt: '2026-01-01T00:00:00.000Z',
  memberCount: 4,
  itemCount: 41,
  myRole: 'owner',
})
const fund = space('s-fund', '資金調達 2027', 'amber')
const hire = space('s-hire', '採用', 'green')

const tab = (id: string, url: string, extra: Partial<Tab> = {}): Tab => ({
  id,
  url,
  title: url,
  faviconUrl: null,
  isLoading: false,
  canGoBack: false,
  canGoForward: false,
  isPrivate: false,
  spaceId: null,
  pinned: false,
  audible: false,
  crashed: false,
  security: 'secure',
  capture: { allowed: true, reason: null, rule: null },
  loadError: null,
  zoomFactor: 1,
  ...extra,
})

const loc = (spaceId: string, urlKey: string, contentHash = 'h') => ({
  itemId: `i-${urlKey}`,
  spaceId,
  urlKey,
  title: 't',
  sharedBy: { id: 'u1', name: '佐伯 遥', avatarUrl: null },
  versionNumber: 2,
  contentHash,
  updatedAt: '2026-11-26T03:14:00.000Z',
})

describe('sidebarView', () => {
  const a = tab('a', 'https://a.example/doc')
  const b = tab('b', 'https://b.example/plan')
  const bank = tab('c', 'https://bank.example/', {
    capture: { allowed: false, reason: 'banking', rule: 'bank.example' },
  })
  const pin = tab('p', 'https://a.example/doc', { pinned: true })
  const tabs: TabsState = {
    windowId: 'w',
    privateWindow: false,
    activeTabId: 'a',
    tabs: [pin, a, b, bank],
  } as TabsState
  const byUrl = {
    'https://a.example/doc': {
      status: 'ready' as const,
      locations: [loc(fund.id, 'https://a.example/doc')],
      error: null,
    },
    'https://b.example/plan': {
      status: 'ready' as const,
      locations: [loc(hire.id, 'https://b.example/plan')],
      error: null,
    },
  }
  const item = { id: 'i1', url: 'https://a.example/doc' } as Item

  it('marks each tab from the local index: this Space, another Space, a lock', () => {
    const v = sidebarView({
      tabs,
      byUrl,
      space: fund,
      spaces: [fund, hire],
      items: [item, { id: 'i2', url: 'https://x.example/' } as Item],
      stale: {},
      attached: [],
      permissions: [],
      me: null,
      signedIn: true,
      shelfRows: 4,
    })
    expect(v.pins.map((r) => r.tab.id)).toEqual(['p'])
    expect(v.tabs.map((r) => r.tab.id)).toEqual(['a', 'b', 'c'])
    expect(v.tabs[0]?.mark).toEqual({ kind: 'fresh', hue: 'amber', name: fund.name })
    expect(v.tabs[1]?.mark).toEqual({ kind: 'elsewhere', hue: 'green', name: '採用' })
    expect(v.tabs[2]?.mark).toEqual({ kind: 'blocked' })
    expect(v.tabs[0]?.active).toBe(true)
    // The shelf row of the item the active tab shows is the current one.
    expect(v.shelf.map((s) => s.current)).toEqual([true, false])
    expect(v.shelfCount).toBe(41)
    expect(v.tabCount).toBe(4)
  })

  it('turns the seal hollow when the local check found the page changed', () => {
    const mark = tabMark(a, {
      byUrl,
      space: fund,
      spaces: [fund],
      stale: { 'a|https://a.example/doc|h': 'stale' },
    })
    expect(mark?.kind).toBe('stale')
  })

  it('gives a private tab no mark at all', () => {
    expect(
      tabMark({ ...a, isPrivate: true }, { byUrl, space: fund, spaces: [fund], stale: {} }),
    ).toBeNull()
  })

  it('keeps the shelf to its row count and fits the rail to the window height', () => {
    const items = Array.from(
      { length: 9 },
      (_, i) => ({ id: `i${i}`, url: `https://x/${i}` }) as Item,
    )
    const v = sidebarView({
      tabs,
      byUrl,
      space: fund,
      spaces: [fund],
      items,
      stale: {},
      attached: [],
      permissions: [],
      me: null,
      signedIn: true,
      shelfRows: 4,
    })
    expect(v.shelf).toHaveLength(4)
    expect(railRows(900)).toBe(17)
    expect(railRows(400)).toBe(3)
  })
})

// ── The two lines ───────────────────────────────────────────────────────────

describe('page edges', () => {
  const g = {
    width: 100,
    height: 60,
    radius: 10,
    ring: 3,
    gap: 1,
    frame: 2,
    lid: 44,
    dash: 7,
    space: 5,
  }
  it('draws the closed ring as one closed path and the open ring without its lid', () => {
    expect(ringPath(g, 'closed').endsWith('Z')).toBe(true)
    const open = ringPath(g, 'open')
    expect(open.endsWith('Z')).toBe(false)
    // The open path starts and ends on the top edge, `lid` px in from the corners.
    expect(open.startsWith('M61 5.5')).toBe(true)
  })

  it('closes the frame dash pattern evenly around the perimeter', () => {
    const f = frameRect(g)
    const perimeter = 2 * (f.width + f.height) - 8 * f.rx + 2 * Math.PI * f.rx
    const n = perimeter / (f.dash + f.gap)
    expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-9)
    expect(f.x).toBe(7 - 5) // 3 + 1 + 1 outside the card
  })

  it('rings what the Space can read, and nothing on Tiger’s own pages', () => {
    expect(ringFor({ name: 'page' }, { state: 'fresh' })).toBe('closed')
    expect(ringFor({ name: 'page' }, { state: 'stale' })).toBe('open')
    expect(ringFor({ name: 'page' }, { state: 'elsewhere' })).toBeNull()
    expect(ringFor({ name: 'space-home', section: 'items' }, { state: 'none' })).toBe('closed')
    expect(ringFor({ name: 'new-tab', tabId: null }, { state: 'fresh' })).toBeNull()
    expect(
      ringFor(
        { name: 'page-problem', tabId: 't', problem: { kind: 'crashed' } },
        { state: 'fresh' },
      ),
    ).toBe('closed')
    expect(
      ringFor(
        {
          name: 'page-problem',
          tabId: 't',
          problem: { kind: 'load-error', code: -105, description: '' },
        },
        { state: 'fresh' },
      ),
    ).toBeNull()
  })
})

describe('load errors', () => {
  it('sorts Chromium net errors into the families of 11.15', () => {
    expect(loadErrorFamily(-105)).toBe('dns')
    expect(loadErrorFamily(-106)).toBe('offline')
    expect(loadErrorFamily(-118)).toBe('timeout')
    expect(loadErrorFamily(-102)).toBe('refused')
    expect(loadErrorFamily(-202)).toBe('certificate')
    expect(loadErrorFamily(-3)).toBe('other')
    expect(loadErrorPoints('dns')).toEqual(['checkAddress', 'checkNetwork'])
    expect(loadErrorPoints('certificate')).toEqual([])
  })
})

// ── Atoms ───────────────────────────────────────────────────────────────────

describe('atoms', () => {
  it('keeps the icon stroke at 1.5 CSS px at every size', () => {
    const { el, unmount } = render(createElement(Icon, { name: 'cross', size: 12 }))
    const svg = el.querySelector('svg')
    expect(svg?.getAttribute('stroke-width')).toBe('2')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.children.length).toBe(ICON_DATA.cross.length)
    unmount()
  })

  it('names a labelled icon for assistive technology', () => {
    const { el, unmount } = render(createElement(Icon, { name: 'lock', label: '共有できません' }))
    expect(el.querySelector('svg')?.getAttribute('role')).toBe('img')
    expect(el.querySelector('title')?.textContent).toBe('共有できません')
    unmount()
  })

  it('shows the seal character from 20 px up only, and carries its own Space', () => {
    const small = render(createElement(Seal, { size: 16, hue: 'amber', char: '資' }))
    expect(small.el.textContent).toBe('')
    expect(small.el.querySelector('[data-space="amber"]')).not.toBeNull()
    small.unmount()
    const big = render(createElement(Seal, { size: 24, hue: 'green', char: '採', hollow: true }))
    expect(big.el.textContent).toBe('採')
    expect(big.el.querySelector('.seal--hollow')).not.toBeNull()
    big.unmount()
    const ai = render(createElement(Seal, { size: 24, ai: true, hue: 'amber' }))
    expect(ai.el.textContent).toBe('虎')
    expect(ai.el.querySelector('[data-space]')).toBeNull()
    ai.unmount()
  })

  it('draws modifier keys as glyphs and other keys as text', () => {
    const { el, unmount } = render(createElement(Keys, { keys: ['cmd', 'T'] }))
    const caps = el.querySelectorAll('kbd')
    expect(caps).toHaveLength(2)
    expect(caps[0]?.querySelector('svg')).not.toBeNull()
    expect(caps[1]?.textContent).toBe('T')
    unmount()
  })

  it('moves a choice with the arrow keys and toggles a checkbox', () => {
    let value: 'a' | 'b' | null = null
    let checked = false
    const view = render(
      createElement('div', null, [
        createElement(Choice<'a' | 'b'>, {
          key: 'c',
          label: 'choice',
          value: 'a',
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ],
          onChange: (v: 'a' | 'b') => {
            value = v
          },
        }),
        createElement(
          Check,
          {
            key: 'k',
            checked: false,
            onChange: (c: boolean) => {
              checked = c
            },
          },
          '次回からも同じにする',
        ),
      ]),
    )
    const radios = view.el.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    expect(radios[0]?.getAttribute('aria-checked')).toBe('true')
    expect(radios[0]?.tabIndex).toBe(0)
    expect(radios[1]?.tabIndex).toBe(-1)
    act(() => {
      radios[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(value).toBe('b')
    act(() => view.el.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click())
    expect(checked).toBe(true)
    view.unmount()
  })
})
