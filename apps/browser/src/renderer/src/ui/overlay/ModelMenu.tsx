import { PROVIDER_COMPANY } from '@tiger/client'
import type { ModelInfo, ModelRef, Provider } from '@tiger/shared'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { LinkButton } from '../components/Button'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

const TIERS: ModelInfo['tier'][] = ['best', 'balanced', 'fast']
const same = (a: ModelRef | null, b: ModelRef | null) =>
  !!a && !!b && a.provider === b.provider && a.id === b.id

/** The models grouped by the company that receives the question, best tier first. Pure. */
export function modelGroups(
  models: readonly ModelInfo[],
): { provider: Provider; company: string | null; models: ModelInfo[]; available: boolean }[] {
  const order: Provider[] = []
  for (const m of models) if (!order.includes(m.provider)) order.push(m.provider)
  return order.map((provider) => {
    const list = models
      .filter((m) => m.provider === provider)
      .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier))
    return {
      provider,
      company: PROVIDER_COMPANY[provider],
      models: list,
      available: list.some((m) => m.available),
    }
  })
}

/**
 * The model menu (12, DESIGN.md 5.5): grouped by the company that receives the question, each
 * group headed by who receives it; tier in type, the default marked, a provider without a key
 * listed with its reason (ink-3, never ink-off for text to read: 15.4 item 23). The choice applies
 * to the next question only.
 */
export function ModelMenu() {
  const t = useOverlayT()
  const api = useOverlaySurface('model-picker')
  const { models, selected, defaultRef, forDefault } = api.props
  const ref = useRef<HTMLDivElement>(null)
  const current = selected ?? defaultRef
  useEffect(() => {
    const on = ref.current?.querySelector<HTMLElement>('.model-row.is-on:not(:disabled)')
    ;(on ?? ref.current?.querySelector<HTMLElement>('.model-row:not(:disabled)'))?.focus()
  }, [])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rows = [
      ...(ref.current?.querySelectorAll<HTMLElement>('.model-row:not(:disabled)') ?? []),
    ]
    const i = rows.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => {
      e.preventDefault()
      rows[(n + rows.length) % rows.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i < 0 ? rows.length - 1 : i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(rows.length - 1)
    else if (e.key === 'Tab') api.dismiss('closed')
  }
  return (
    <div
      ref={ref}
      className="menu menu--models"
      role="menu"
      aria-label={t('models.menuLabel')}
      onKeyDown={onKeyDown}
    >
      {forDefault ? (
        <button
          type="button"
          className="model-row model-row--server"
          role="menuitem"
          tabIndex={-1}
          onClick={() => api.resolve('server')}
        >
          <span className="model-check">
            <Icon name="retry" size={14} />
          </span>
          <span className="model-name">{t('models.serverDefault')}</span>
        </button>
      ) : null}
      {modelGroups(models).map((g) => (
        // biome-ignore lint/a11y/useSemanticElements: a group of menu items (ARIA menu pattern), not a form fieldset
        <div role="group" aria-label={g.company ?? t('models.local')} key={g.provider}>
          <header className={g.available ? 'model-head' : 'model-head is-off'}>
            <b>{g.company ?? t('models.local')}</b>
            <span>
              {!g.available
                ? t('models.noKey')
                : g.company
                  ? t('provider.sendsTo', { company: g.company })
                  : t('provider.local')}
            </span>
          </header>
          {g.models.map((m) => {
            const on = same(m, current)
            return (
              <button
                type="button"
                key={m.id}
                className={on ? 'model-row is-on' : 'model-row'}
                role="menuitemradio"
                aria-checked={on}
                disabled={!m.available}
                tabIndex={-1}
                onClick={() => api.resolve({ provider: m.provider, id: m.id })}
              >
                <span className="model-check">{on ? <Icon name="check" size={14} /> : null}</span>
                <span className="model-name">{m.label}</span>
                {same(m, defaultRef) ? (
                  <span className="model-def">{t('models.default')}</span>
                ) : null}
                <span className="model-tier">{t(`models.tier.${m.tier}`)}</span>
              </button>
            )
          })}
        </div>
      ))}
      {forDefault ? null : (
        <footer className="model-foot">
          <span>{t('models.nextOnly')}</span>
          <LinkButton onClick={() => api.resolve('default')}>
            {t('models.changeDefault')}
          </LinkButton>
        </footer>
      )}
    </div>
  )
}
