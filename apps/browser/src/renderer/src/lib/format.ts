import type { Locale } from '@tiger/shared'

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/**
 * When, as a byline writes it (DESIGN.md 2.5): `今日12:14`, `昨日18:40`, then `11/23 09:02`, in the
 * local time zone. Japanese carries no typed space next to a kanji: `text-autospace` draws the gap
 * (15.4 item 22).
 */
export function formatWhen(iso: string, now: number, locale: Locale): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const today = new Date(now)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dayKey(d) === dayKey(today)) return locale === 'ja' ? `今日${time}` : `Today ${time}`
  if (dayKey(d) === dayKey(yesterday)) return locale === 'ja' ? `昨日${time}` : `Yesterday ${time}`
  const date = `${d.getMonth() + 1}/${pad(d.getDate())}`
  return `${date} ${time}`
}

/** Clock time only (`14:36`): for things that happened today on this Mac. */
export function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The family name: the part before the first space (`佐伯 遥` → `佐伯`), used in the sidebar. */
export function familyName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

/**
 * The parts of a URL as the capsule draws it (U-M2): subdomain, registrable domain (in ink 600),
 * path. Only a heuristic for the registrable domain: the last two labels, or three under a
 * two-letter second-level such as `co.jp`.
 */
export function urlParts(url: string): { sub: string; domain: string; rest: string } | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  const host = u.hostname
  const labels = host.split('.')
  let take = 2
  const second = labels[labels.length - 2] ?? ''
  if (
    labels.length > 2 &&
    /^[a-z]{2}$/.test(labels[labels.length - 1] ?? '') &&
    /^(co|ne|or|ac|go|ed|lg|gr|com|net|org|gov|edu)$/.test(second)
  )
    take = 3
  if (/^\d+(\.\d+){3}$/.test(host) || labels.length <= take) take = labels.length
  const domain = labels.slice(-take).join('.')
  const sub = labels.length > take ? `${labels.slice(0, -take).join('.')}.` : ''
  const port = u.port ? `:${u.port}` : ''
  const path = u.pathname === '/' && !u.search && !u.hash ? '' : u.pathname
  return { sub, domain: domain + port, rest: `${path}${u.search}${u.hash}` }
}

/** The host of a URL without `www.`, or the URL itself. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/**
 * A day separator in a thread: `今日11月26日（木）`, `11月25日（水）`; English `Today, Nov 26`. No typed
 * space next to Japanese (15.4 item 22).
 */
export function formatDay(iso: string, now: number, locale: Locale): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = dayKey(d) === dayKey(new Date(now))
  if (locale === 'ja') {
    const w = '日月火水木金土'[d.getDay()]
    return `${today ? '今日' : ''}${d.getMonth() + 1}月${d.getDate()}日（${w}）`
  }
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' })
  return today ? `Today, ${date}` : date
}

/** A date without the time (`12/9`), for expiries and join dates; the same in both locales. */
export function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`
}
