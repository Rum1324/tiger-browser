import type { SpaceHue } from '@tiger/shared'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useT } from '../../app/context'
import { useFirstRun } from '../../features/first-run'
import { useSignIn } from '../../features/session'
import { Button, LinkButton } from '../components/Button'
import { FieldLabel, Input } from '../components/Field'
import { sealChar } from '../components/Seal'
import { Icon, type IconName } from '../icons/Icon'
import { MiniEdge, Swatches } from '../overlay/CreateSpaceDialog'
import { DevSignIn, devSignInEnabled } from './DevSignIn'

/**
 * The two-column setup card (DESIGN.md 5.6) shared by sign-in (20a) and first run (06): the step
 * line, a title, one sentence and the form at the left; what the member should know at the right,
 * on paper-2.
 */
function SetupSteps({ step }: { step: 0 | 1 }) {
  const t = useT()
  const steps = [
    step > 0 ? t('setup.step.signedIn') : t('setup.step.signIn'),
    t('setup.step.space'),
    t('setup.step.invite'),
  ]
  return (
    <p className="setup-step">
      {steps.map((s, i) => (
        <span key={s} className="setup-step-part">
          {i > 0 ? <i className="sep">・</i> : null}
          {i === step ? <b aria-current="step">{s}</b> : <span>{s}</span>}
        </span>
      ))}
    </p>
  )
}

function LegendItem({ lead, title, note }: { lead: ReactNode; title: ReactNode; note: string }) {
  return (
    <li>
      {lead}
      <div>
        <b>{title}</b>
        <p>{note}</p>
      </div>
    </li>
  )
}

/**
 * Sign in (20a, DESIGN.md 11.13): Google sign-in runs in the system browser; while it does, the
 * button gives way to a still dot, 「ブラウザで続けてください…」 and 「待つのをやめる」. A failure is the
 * halt block under the button. 「サインインせずに使う」 leaves Tiger a plain browser. While the session
 * boots, only the title shows (no spinner).
 */
export function SignIn() {
  const t = useT()
  const s = useSignIn()
  const { skip } = useFirstRun()
  const booting = s.status === 'booting'
  const waiting = s.status === 'signingIn'
  // A failure of the developer form shows under that form, not in the Google block.
  const [viaDev, setViaDev] = useState(false)
  const failed = s.error && s.error.key !== 'google.flow.cancelled' ? s.error : null
  const offline = s.status === 'offline'
  const items: [IconName, string, string][] = [1, 2, 3, 4].map((n) => {
    const [b, p] = t(`signIn.receives.${n}` as 'signIn.receives.1').split('／')
    return [(['person', 'lock', 'doc', 'laptop'] as const)[n - 1] as IconName, b ?? '', p ?? '']
  })
  return (
    <div className="setup" data-testid="surface-sign-in">
      <section className="setup-form">
        <SetupSteps step={0} />
        <h1>{t('signIn.title')}</h1>
        {booting ? null : (
          <>
            <p className="setup-lede">{t('signIn.note')}</p>
            {s.invitePending ? (
              <p className="setup-invite" data-testid="sign-in-invite">
                {t('invite.afterSignIn')}
              </p>
            ) : null}
            <div className="setup-go setup-go--stack">
              {waiting ? (
                <div className="setup-wait" role="status">
                  <i aria-hidden="true" />
                  <span>{t('signIn.waiting')}</span>
                  <LinkButton data-testid="sign-in-cancel" onClick={() => void s.cancel()}>
                    {t('signIn.stopWaiting')}
                  </LinkButton>
                </div>
              ) : (
                <Button
                  variant="ink"
                  size="lg"
                  icon="exportOut"
                  data-testid="sign-in-google"
                  data-autofocus
                  onClick={() => {
                    setViaDev(false)
                    void s.signInWithGoogle()
                  }}
                >
                  {t('signIn.google')}
                </Button>
              )}
              <span className="field-help">{t('signIn.browserNote')}</span>
            </div>
            {(failed || offline) && !viaDev ? (
              <div className="halt setup-halt" role="alert">
                <div className="halt-head">
                  <Icon name={offline ? 'offline' : 'warn'} />
                  {t('signIn.failed')}
                </div>
                <p>{offline ? t('signIn.offline') : failed ? t(failed.key, failed.vars) : ''}</p>
                <div className="halt-actions">
                  <Button size="sm" icon="retry" onClick={() => void s.signInWithGoogle()}>
                    {t('common.retry')}
                  </Button>
                </div>
              </div>
            ) : null}
            {/* `import.meta.env.DEV` is written out so a production build folds this to nothing. */}
            {import.meta.env.DEV && devSignInEnabled() && !waiting ? (
              <DevSignIn
                working={s.working}
                error={viaDev ? failed : null}
                onSubmit={(email, name) => {
                  setViaDev(true)
                  void s.devLogin(email, name)
                }}
              />
            ) : null}
            <p className="setup-alt">
              <LinkButton data-testid="first-run-skip" onClick={skip}>
                {t('firstRun.skip')}
              </LinkButton>
              <span className="field-help">{t('signIn.skipNote')}</span>
            </p>
          </>
        )}
      </section>
      <section className="setup-legend" aria-labelledby="sign-in-legend">
        <h2 id="sign-in-legend">{t('signIn.receives')}</h2>
        <ul className="legend legend--glyph">
          {items.map(([icon, b, p]) => (
            <LegendItem key={icon} lead={<Icon name={icon} />} title={b} note={p} />
          ))}
        </ul>
        <p className="legend-foot">
          <Icon name="key" size={14} />
          <span>{t('signIn.noAutofill')}</span>
        </p>
      </section>
    </div>
  )
}

/**
 * First run (06): create the first Space (name, seal, colour) and learn the four page edges. The
 * seal follows the name's first character (Space.seal is not in the contract yet). On success the
 * window becomes that Space.
 */
export function FirstRun() {
  const t = useT()
  const f = useFirstRun()
  const [name, setName] = useState('')
  const [hue, setHue] = useState<SpaceHue>(f.hue)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const trimmed = name.trim()
  const edges: ['none' | 'closed' | 'open' | 'frame', string][] = [
    ['none', 'firstRun.edge.none'],
    ['closed', 'firstRun.edge.closed'],
    ['open', 'firstRun.edge.open'],
    ['frame', 'firstRun.edge.frame'],
  ]
  return (
    <div className="setup" data-testid="surface-first-run" data-space={hue}>
      <form
        className="setup-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (trimmed && !f.busy) void f.create(trimmed, hue)
        }}
      >
        <SetupSteps step={1} />
        <h1>{t('firstRun.title')}</h1>
        <p className="setup-lede">{t('spaces.createLede')}</p>
        <div className="field">
          <FieldLabel htmlFor="first-space-name">{t('spaces.nameLabel')}</FieldLabel>
          <Input
            ref={input}
            id="first-space-name"
            value={name}
            maxLength={80}
            autoComplete="off"
            data-testid="first-run-name"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field field--row">
          <div>
            <FieldLabel>{t('spaces.seal')}</FieldLabel>
            <span
              className="input input--seal"
              role="img"
              aria-label={`${t('spaces.sealReadOnly')}：${sealChar(name)}`}
            >
              {sealChar(name)}
            </span>
          </div>
          <p className="field-help">{t('firstRun.sealHelp')}</p>
        </div>
        <div className="field">
          <FieldLabel>{t('spaces.color')}</FieldLabel>
          <Swatches value={hue} onChange={setHue} t={t} />
          <p className="field-help">{t('firstRun.colorHelp')}</p>
        </div>
        <div className="setup-go">
          <Button
            type="submit"
            variant="space"
            keys={['return']}
            disabled={!trimmed || f.busy}
            data-testid="first-run-create"
          >
            {f.busy ? t('spaces.creating') : t('spaces.createConfirm')}
          </Button>
          <span className="field-help">{t('firstRun.inviteLater')}</span>
        </div>
        {f.error ? (
          <p className="field-error" role="alert">
            <Icon name="warn" size={14} />
            <span>{t(f.error.key, f.error.vars)}</span>
          </p>
        ) : null}
      </form>
      <section className="setup-legend" aria-labelledby="first-run-legend">
        <h2 id="first-run-legend">{t('firstRun.legend')}</h2>
        <ul className="legend">
          {edges.map(([kind, key]) => {
            const [b1, b2, p] = t(key as 'firstRun.edge.none').split('／')
            return (
              <LegendItem
                key={kind}
                lead={<MiniEdge kind={kind} />}
                title={
                  <>
                    {b1}
                    <i className="sep">・</i>
                    {b2}
                  </>
                }
                note={p ?? ''}
              />
            )
          })}
        </ul>
        <p className="legend-foot">
          <Icon name="lock" size={14} />
          <span>{t('firstRun.legendFoot')}</span>
        </p>
      </section>
    </div>
  )
}
