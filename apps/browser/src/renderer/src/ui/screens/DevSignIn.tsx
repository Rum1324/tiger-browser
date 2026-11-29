import { type FormEvent, useState } from 'react'
import { useT } from '../../app/context'
import type { Notice } from '../../i18n'
import { Button } from '../components/Button'
import { FieldError, FieldLabel, Input } from '../components/Field'

/**
 * The one gate for the developer sign-in. `import.meta.env.DEV` is true only under the
 * electron-vite dev server; a production build replaces it with `false`. The argument exists so a
 * unit test can cover both values.
 */
export function devSignInEnabled(dev: boolean = import.meta.env.DEV): boolean {
  return dev
}

/**
 * Developer sign-in (any email, no password; the server must run with AUTH_DEV_LOGIN=1). A small,
 * quiet form under the Google button: it is a tool for whoever runs Tiger from source, not a second
 * way to sign in. A refusal shows the server's message for its error code.
 */
export function DevSignIn({
  onSubmit,
  working,
  error,
}: {
  onSubmit(email: string, name: string): void
  working: boolean
  error: Notice | null
}) {
  const t = useT()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const ready = email.trim() !== '' && name.trim() !== '' && !working
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (ready) onSubmit(email.trim(), name.trim())
  }
  return (
    <form className="setup-dev" data-testid="sign-in-dev" onSubmit={submit}>
      <p className="setup-dev-note field-help">{t('signIn.devNote')}</p>
      <div className="setup-dev-fields">
        <div className="field">
          <FieldLabel htmlFor="dev-email">{t('signIn.email')}</FieldLabel>
          <Input
            id="dev-email"
            size="sm"
            type="email"
            autoComplete="off"
            value={email}
            data-testid="sign-in-dev-email"
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <FieldLabel htmlFor="dev-name">{t('signIn.name')}</FieldLabel>
          <Input
            id="dev-name"
            size="sm"
            autoComplete="off"
            value={name}
            data-testid="sign-in-dev-name"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={!ready} data-testid="sign-in-dev-submit">
        {t('signIn.dev')}
      </Button>
      {error ? <FieldError>{t(error.key, error.vars)}</FieldError> : null}
    </form>
  )
}
