import { Fragment, type ReactNode, useEffect, useId, useMemo, useRef } from 'react'
import type { CommandDescriptor, PaletteGroup } from '../../app/commands'
import { useNow } from '../../app/useNow'
import { createPaletteModel, type PaletteProps, type PaletteRow } from '../../features/palette'
import type { UiKey } from '../../i18n'
import { formatWhen, hostOf } from '../../lib/format'
import { useStore } from '../../lib/store'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Byline } from '../components/Byline'
import { Keys } from '../components/Keys'
import { Seal, sealChar } from '../components/Seal'
import { cx } from '../cx'
import { Icon, type IconName } from '../icons/Icon'
import { sourceIcon } from '../source'
import { useOverlayBridge, useOverlayLocale, useOverlayT } from './text'

const GROUP_LABEL: Record<PaletteGroup, UiKey> = {
  tabs: 'palette.group.openTabs',
  shared: 'palette.group.shared',
  commands: 'palette.group.commands',
  bookmarks: 'palette.group.bookmarks',
  history: 'palette.group.history',
  go: 'palette.group.searchAsk',
}

/** The query's first occurrence in a title, marked (5.5: match 600 with a 2 px underline). */
function marked(title: string, query: string): ReactNode {
  const q = query.trim()
  const at = q ? title.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (at < 0) return title
  return (
    <>
      {title.slice(0, at)}
      <mark>{title.slice(at, at + q.length)}</mark>
      {title.slice(at + q.length)}
    </>
  )
}

/**
 * The command palette (DESIGN.md 5.5, shot 08): one field, then open tabs, the Space's shared items,
 * commands, history, and search and ask. It never sends anything to a model (15.1 item 1): 「スペース
 * に聞く」 opens the ask panel with the text in its composer, where the company is named. What it
 * searches is titles and addresses, on this Mac (the items' titles came with the props).
 */
export function Palette() {
  const t = useOverlayT()
  const locale = useOverlayLocale()
  const now = useNow()
  const bridge = useOverlayBridge()
  const api = useOverlaySurface('palette')
  const props = api.props as PaletteProps
  const labelOf = (c: CommandDescriptor) => t(c.label.key, c.label.vars)
  // biome-ignore lint/correctness/useExhaustiveDependencies: one model per opened palette
  const model = useMemo(
    () =>
      createPaletteModel({
        bridge: bridge ?? { invoke: (async () => []) as never },
        props,
        labelOf,
      }),
    [api.id],
  )
  useEffect(() => () => model.dispose(), [model])
  const state = useStore(model.store, (s) => s)
  const listId = useId()
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    body.current
      ?.querySelector<HTMLElement>(`[data-index="${state.selected}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [state.selected])

  const history = props.mode === 'history'
  const groups: { group: PaletteGroup; rows: { row: PaletteRow; index: number }[] }[] = []
  state.rows.forEach((row, index) => {
    const last = groups[groups.length - 1]
    if (last && last.group === row.group) last.rows.push({ row, index })
    else groups.push({ group: row.group, rows: [{ row, index }] })
  })
  const optionId = (i: number) => `${listId}-${i}`

  const rowParts = (
    row: PaletteRow,
    on: boolean,
  ): { ico: ReactNode; title: ReactNode; by?: ReactNode; sub?: string; trail?: ReactNode } => {
    const glyph = (name: IconName) => <Icon name={name} />
    switch (row.kind) {
      case 'command':
        return { ico: glyph('chevRight'), title: marked(labelOf(row.command), state.query) }
      case 'item':
        return {
          ico: glyph(sourceIcon(row.item.sourceType)),
          title: marked(row.item.title, state.query),
          by: (
            <Byline
              parts={[
                row.item.by,
                t('byline.version', { version: row.item.version }),
                formatWhen(row.item.updatedAt, now, locale),
              ]}
            />
          ),
          trail: on ? <Keys keys={['return']} /> : null,
        }
      case 'ask':
        return {
          ico: glyph('chat'),
          title: t('palette.ask', { query: row.text }),
          sub: props.ask ? t('palette.askNote', { count: props.ask.itemCount }) : undefined,
          trail: <Keys keys={['cmd', 'return']} />,
        }
      case 'suggestion': {
        const sg = row.suggestion
        const fav = sg.tabId ? props.favicons?.[sg.tabId] : undefined
        const ico = fav ? (
          <img className="fav" src={fav} alt="" width={16} height={16} />
        ) : (
          glyph(sg.kind === 'search' ? 'search' : sg.kind === 'bookmark' ? 'bookmark' : 'globe')
        )
        if (sg.kind === 'search')
          return { ico, title: t('palette.search', { query: state.query.trim() || sg.title }) }
        return {
          ico,
          title: marked(sg.title || sg.url, state.query),
          sub: hostOf(sg.url),
          trail:
            sg.kind === 'tab' ? (
              <>
                {sg.tabId && props.tabSeals?.[sg.tabId] ? (
                  <Seal
                    size={16}
                    hue={props.tabSeals[sg.tabId]?.hue}
                    char={sealChar(props.tabSeals[sg.tabId]?.name ?? '')}
                  />
                ) : null}
                {on ? (
                  <>
                    <span className="pal-hint">{t('palette.switchTab')}</span>
                    <Keys keys={['return']} />
                  </>
                ) : null}
              </>
            ) : null,
        }
      }
    }
  }

  return (
    <section className="palette" aria-label={t('palette.label')} data-testid="overlay-palette">
      <div className="pal-field">
        <Icon name="search" />
        <input
          className="pal-input"
          data-autofocus=""
          data-testid="palette-input"
          role="combobox"
          aria-expanded={state.rows.length > 0}
          aria-controls={listId}
          aria-activedescendant={state.rows.length ? optionId(state.selected) : undefined}
          aria-label={t('palette.label')}
          placeholder={t(history ? 'palette.historyPlaceholder' : 'palette.placeholder')}
          value={state.query}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => model.setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              const c = model.askChoice()
              if (c) api.resolve(c)
              return
            }
            const r = model.handleKey(e.key)
            if (!r.handled) return
            e.preventDefault()
            if (r.choice) api.resolve(r.choice)
          }}
        />
        <Keys keys={['esc']} />
      </div>
      <div
        className="pal-body"
        ref={body}
        id={listId}
        role="listbox"
        aria-label={t('palette.label')}
      >
        {state.rows.length === 0 && state.query.trim() ? (
          <p className="pal-empty">{t('palette.empty')}</p>
        ) : null}
        {groups.map((g) => (
          <Fragment key={`${g.group}-${g.rows[0]?.index}`}>
            <h3 className="pal-sec">{t(GROUP_LABEL[g.group])}</h3>
            <ul role="presentation">
              {g.rows.map(({ row, index }) => {
                const on = index === state.selected
                const p = rowParts(row, on)
                return (
                  <li key={index} role="presentation">
                    {/* biome-ignore lint/a11y/useFocusableInteractive: the field keeps focus (aria-activedescendant) */}
                    <div
                      id={optionId(index)}
                      role="option"
                      aria-selected={on}
                      data-index={index}
                      data-row-kind={row.kind}
                      className={cx('pal-row', on && 'is-on')}
                      onPointerMove={() => !on && model.select(index)}
                      onPointerDown={(e) => {
                        e.preventDefault()
                        model.select(index)
                        const c = model.choice()
                        if (c) api.resolve(c)
                      }}
                    >
                      <span className="pal-ico">{p.ico}</span>
                      <span className="pal-title">{p.title}</span>
                      {p.by}
                      {p.sub ? <span className="pal-sub">{p.sub}</span> : null}
                      <span className="pal-trail">{p.trail}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Fragment>
        ))}
      </div>
      <footer className="pal-foot">
        <span>
          <Keys keys={['up', 'down']} />
          {t('palette.foot.choose')}
        </span>
        <span>
          <Keys keys={['return']} />
          {t('palette.foot.open')}
        </span>
        {props.ask && !history ? (
          <span>
            <Keys keys={['cmd', 'return']} />
            {t('palette.foot.ask')}
          </span>
        ) : null}
        <span className="grow" />
        <span>{t('palette.foot.scope')}</span>
      </footer>
    </section>
  )
}
