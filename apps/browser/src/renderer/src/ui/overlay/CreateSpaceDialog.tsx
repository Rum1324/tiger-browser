import type { SpaceHue } from '@tiger/shared'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { SPACE_HUES } from '../../features/hues'
import type { Translate } from '../../i18n'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import type { CreateSpaceProps } from '../../overlay/surfaces'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { FieldLabel, Input } from '../components/Field'
import { sealChar } from '../components/Seal'
import { cx } from '../cx'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

const MAX_NAME = 80

/**
 * The colour picker of 16a2 and 06 (DESIGN.md 11.6): eight swatches as a radiogroup (墨 is the
 * private window's, 15.4 item 21). Left and Right move and choose; only the chosen one is a tab stop.
 */
export function Swatches({
  value,
  onChange,
  t,
}: {
  value: SpaceHue
  onChange(hue: SpaceHue): void
  t: Translate
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0
    if (!step) return
    e.preventDefault()
    const next = (i + step + SPACE_HUES.length) % SPACE_HUES.length
    const hue = SPACE_HUES[next]
    if (!hue) return
    onChange(hue)
    refs.current[next]?.focus()
  }
  return (
    <div className="swatches" role="radiogroup" aria-label={t('spaces.colorLabel')}>
      {SPACE_HUES.map((hue, i) => {
        const on = hue === value
        return (
          <span key={hue} className="swatch-cell">
            {/* biome-ignore lint/a11y/useSemanticElements: a radiogroup of drawn swatches with roving focus; native radios cannot draw the chip */}
            <button
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              className={cx('swatch', on && 'is-on')}
              data-space={hue}
              data-testid={`swatch-${hue}`}
              onClick={() => onChange(hue)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="swatch-chip">{on ? <Icon name="check" size={14} /> : null}</span>
              <span className="swatch-name">{t(`hue.${hue}`)}</span>
            </button>
          </span>
        )
      })}
    </div>
  )
}

/**
 * The edges of the miniature page (prototype boot.js drawEdges, mini branch): the 50 × 30 card has a
 * 2 px ring in the Space's colour (closed, or open with a lid of 5) and a 1.5 px dashed frame at
 * half the page's dash. Fixed geometry, so the SVG is static.
 */
function miniEdgeSvg(kind: 'none' | 'closed' | 'open' | 'frame') {
  const P = 7
  const w = 50
  const h = 30
  const R = 4
  const RW = 2
  const FW = 1.5
  const LID = 5
  const o = RW / 2
  const [x0, y0, x1, y1, r] = [P - o, P - o, P + w + o, P + h + o, R + o]
  const ring =
    kind === 'closed' ? (
      <rect
        className="edge-ring"
        x={x0}
        y={y0}
        width={x1 - x0}
        height={y1 - y0}
        rx={r}
        style={{ strokeWidth: RW }}
      />
    ) : kind === 'open' ? (
      <path
        className="edge-ring"
        style={{ strokeWidth: RW }}
        d={`M${x0 + r + LID} ${y0}H${x0 + r}A${r} ${r} 0 0 0 ${x0} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 0 ${x0 + r} ${y1}H${x1 - r}A${r} ${r} 0 0 0 ${x1} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 0 ${x1 - r} ${y0}H${x1 - r - LID}`}
      />
    ) : null
  let frame = null
  if (kind === 'frame') {
    const d = FW / 2
    const fw = w + 2 * d
    const fh = h + 2 * d
    const fr = R + d
    const per = 2 * (fw + fh) - 8 * fr + 2 * Math.PI * fr
    const dash = 3.5
    const n = Math.round(per / (dash + 2.5))
    frame = (
      <rect
        className="edge-frame"
        x={P - d}
        y={P - d}
        width={fw}
        height={fh}
        rx={fr}
        style={{ strokeWidth: FW }}
        strokeDasharray={`${dash} ${per / n - dash}`}
      />
    )
  }
  if (!ring && !frame) return null
  return (
    <svg
      className="edge"
      width={w + 2 * P}
      height={h + 2 * P}
      viewBox={`0 0 ${w + 2 * P} ${h + 2 * P}`}
      aria-hidden="true"
    >
      {ring}
      {frame}
    </svg>
  )
}

/** The miniature window of 06 and 16a2: a card with the page edge drawn (none, closed, open, frame). */
export function MiniEdge({ kind }: { kind: 'none' | 'closed' | 'open' | 'frame' }) {
  return (
    <span className="mini" data-kind={kind} aria-hidden="true">
      <span className="mini-card">{miniEdgeSvg(kind)}</span>
    </span>
  )
}

/**
 * Create a Space (16a2), or change its name and colour (「名前・印・色を変える…」). The dialog carries
 * the hue being chosen, so the seal field and the confirm button follow the swatch; the window
 * behind does not change until the Space exists. The seal is the first character of the name and is
 * read-only until the contract carries Space.seal (DESIGN.md 14).
 */
export function CreateSpaceDialog() {
  const t = useOverlayT()
  const api = useOverlaySurface('create-space')
  const p = api.props as CreateSpaceProps
  const [name, setName] = useState(p.name)
  const [hue, setHue] = useState<SpaceHue>(p.hue)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const trimmed = name.trim()
  const edit = p.mode === 'edit'
  const submit = () => {
    if (!trimmed || p.busy) return
    api.emit({ type: 'create', name: trimmed, hue })
  }
  return (
    <form
      className="dialog-form"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Dialog
        className="dialog--form"
        hue={hue}
        title={t(edit ? 'spaces.editTitle' : 'spaces.create')}
        footNote={edit ? undefined : t('spaces.ownerNote')}
        error={p.error ? t(p.error.key, p.error.vars) : null}
        footer={
          <>
            <Button disabled={p.busy} onClick={() => api.emit({ type: 'cancel' })}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="space"
              keys={['return']}
              disabled={!trimmed || p.busy}
              data-testid="create-space-confirm"
            >
              {p.busy
                ? t(edit ? 'spaces.saving' : 'spaces.creating')
                : t(edit ? 'common.save' : 'spaces.createConfirm')}
            </Button>
          </>
        }
      >
        {edit ? null : <p className="dialog-lede">{t('spaces.createLede')}</p>}
        <div className="form-row">
          <div className="field field--grow">
            <FieldLabel htmlFor="space-name">{t('spaces.nameLabel')}</FieldLabel>
            <Input
              ref={input}
              id="space-name"
              value={name}
              maxLength={MAX_NAME}
              autoComplete="off"
              data-testid="create-space-name"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <FieldLabel>{t('spaces.seal')}</FieldLabel>
            <span
              className="input input--seal"
              role="img"
              aria-label={`${t('spaces.sealReadOnly')}：${sealChar(name)}`}
            >
              {sealChar(name)}
            </span>
          </div>
        </div>
        <div className="field">
          <FieldLabel>{t('spaces.color')}</FieldLabel>
          <Swatches value={hue} onChange={setHue} t={t} />
        </div>
        <p className="dialog-note dialog-note--mini">
          <MiniEdge kind="closed" />
          <span>{t('spaces.colorNote')}</span>
        </p>
      </Dialog>
    </form>
  )
}
