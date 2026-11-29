// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServicesProvider } from '../../../src/renderer/src/app/context'
import { devSignInEnabled } from '../../../src/renderer/src/ui/screens/DevSignIn'
import { SignIn } from '../../../src/renderer/src/ui/screens/Setup'
import { makeWorld, type World, waitFor } from './world'

describe('devSignInEnabled', () => {
  it('follows the flag it is given', () => {
    expect(devSignInEnabled(true)).toBe(true)
    expect(devSignInEnabled(false)).toBe(false)
  })
  it('defaults to import.meta.env.DEV', () => {
    vi.stubEnv('DEV', true)
    expect(devSignInEnabled()).toBe(true)
    vi.stubEnv('DEV', false)
    expect(devSignInEnabled()).toBe(false)
  })
})

describe('the developer sign-in on the sign-in screen', () => {
  let w: World | undefined
  afterEach(() => {
    vi.unstubAllEnvs()
    w?.dispose()
    document.body.innerHTML = ''
  })

  async function mount() {
    const world = await makeWorld({ signedIn: false })
    w = world
    await waitFor(() => world.client.session.store.getState().status === 'signedOut', 'signed out')
    const el = document.createElement('div')
    document.body.appendChild(el)
    const root = createRoot(el)
    await act(async () => {
      root.render(
        createElement(ServicesProvider, { services: world.services }, createElement(SignIn)),
      )
    })
    return el
  }

  function type(input: HTMLInputElement, value: string) {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => {
      set?.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  it('is absent when the gate is false', async () => {
    vi.stubEnv('DEV', false)
    const el = await mount()
    expect(el.querySelector('[data-testid="sign-in-google"]')).not.toBeNull()
    expect(el.querySelector('[data-testid="sign-in-dev"]')).toBeNull()
  })

  it('is present when the gate is true, and calls devLogin with the typed values', async () => {
    vi.stubEnv('DEV', true)
    const el = await mount()
    const devLogin = vi.fn(async () => {})
    if (!w) throw new Error('no world')
    w.client.session.devLogin = devLogin
    const form = el.querySelector('[data-testid="sign-in-dev"]')
    expect(form).not.toBeNull()
    const submit = el.querySelector<HTMLButtonElement>('[data-testid="sign-in-dev-submit"]')
    expect(submit?.textContent).toBe('開発用サインイン')
    expect(submit?.disabled).toBe(true)
    type(
      el.querySelector<HTMLInputElement>('[data-testid="sign-in-dev-email"]') as HTMLInputElement,
      ' a@b.test ',
    )
    type(
      el.querySelector<HTMLInputElement>('[data-testid="sign-in-dev-name"]') as HTMLInputElement,
      'Aki',
    )
    expect(submit?.disabled).toBe(false)
    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(devLogin).toHaveBeenCalledWith('a@b.test', 'Aki')
  })

  it('shows the server refusal for dev_login_disabled', async () => {
    vi.stubEnv('DEV', true)
    const el = await mount()
    if (!w) throw new Error('no world')
    const session = w.client.session
    session.devLogin = async () => {
      session.store.setState({
        status: 'signedOut',
        user: null,
        error: { kind: 'api', code: 'dev_login_disabled', message: 'x', status: 403 } as never,
      })
    }
    type(
      el.querySelector<HTMLInputElement>('[data-testid="sign-in-dev-email"]') as HTMLInputElement,
      'a@b.test',
    )
    type(
      el.querySelector<HTMLInputElement>('[data-testid="sign-in-dev-name"]') as HTMLInputElement,
      'Aki',
    )
    await act(async () => {
      el.querySelector('[data-testid="sign-in-dev"]')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })
    const alert = el.querySelector('[data-testid="sign-in-dev"] [role="alert"]')
    expect(alert?.textContent).toBe('開発用ログインは無効です。Googleでサインインしてください。')
    // The Google failure block does not repeat it.
    expect(el.querySelector('.setup-halt')).toBeNull()
  })
})
