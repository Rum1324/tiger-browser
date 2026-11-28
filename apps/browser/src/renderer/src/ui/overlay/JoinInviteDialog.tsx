import { useEffect, useRef, useState } from 'react'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { FieldLabel, Input } from '../components/Field'
import { useOverlayT } from './text'

/**
 * 「招待リンクで参加…」 (DESIGN.md 11.5): one field and 「参加する」. A link the client cannot read
 * shows the field error; a readable one goes on to the accept dialog with its preview (16c), so
 * nothing is joined from here.
 */
export function JoinInviteDialog() {
  const t = useOverlayT()
  const api = useOverlaySurface('join-invite')
  const [link, setLink] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const error = api.props.error
  return (
    <form
      className="dialog-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (link.trim()) api.emit({ type: 'join', link: link.trim() })
      }}
    >
      <Dialog
        className="dialog--form dialog--join"
        title={t('spaceMenu.joinTitle')}
        footer={
          <>
            <Button onClick={() => api.emit({ type: 'cancel' })}>{t('common.cancel')}</Button>
            <Button
              type="submit"
              variant="ink"
              keys={['return']}
              disabled={!link.trim()}
              data-testid="join-invite-confirm"
            >
              {t('invite.accept')}
            </Button>
          </>
        }
      >
        <p className="dialog-lede">{t('spaceMenu.joinLede')}</p>
        <div className="field">
          <FieldLabel htmlFor="invite-link">{t('invite.paste')}</FieldLabel>
          <Input
            ref={input}
            id="invite-link"
            mono
            value={link}
            autoComplete="off"
            spellCheck={false}
            placeholder="https://…/invite#…"
            data-testid="join-invite-link"
            error={error ? t(error.key, error.vars) : undefined}
            onChange={(e) => setLink(e.target.value)}
          />
        </div>
      </Dialog>
    </form>
  )
}
