import { useOverlaySurface } from '../../overlay/OverlayRoot'
import type { InviteSheetProps } from '../../overlay/surfaces'
import { formatDate } from '../../lib/format'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Dialog, DialogColumns, DialogNote } from '../components/Dialog'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

/**
 * Accept an invite (16c, DESIGN.md 11.8 and 15.3 item 18): which Space, who invited, its size and
 * expiry, from the server's preview, before anything is joined; then what joining changes and what
 * it does not, and the account that joins. The dialog carries the invited Space's hue. While the
 * preview loads, the head is the plain seal with the link glyph and 参加する waits. A refused invite
 * replaces the columns with the error block and offers only 閉じる (and サインアウト for an invite
 * bound to another address).
 */
export function InviteDialog() {
  const t = useOverlayT()
  const api = useOverlaySurface('invite')
  const p = api.props as InviteSheetProps
  const pv = p.preview
  const refused = !!p.error && !p.busy
  const lead = pv ? (
    <Seal size={40} hue={pv.hue} char={sealChar(pv.spaceName)} />
  ) : (
    <Seal size={40} plain={<Icon name="link" />} />
  )
  const title = refused
    ? t('invite.unusable')
    : pv
      ? t('invite.title', { space: pv.spaceName })
      : t('invite.offerTitle')
  const byline = pv ? (
    <Byline
      parts={[
        t('invite.by', { name: pv.invitedBy.name }),
        t('spaces.memberCount', { count: pv.memberCount }),
        t('spaces.items', { count: pv.itemCount }),
        t('invite.validUntil', { date: formatDate(pv.expiresAt) }),
      ]}
    />
  ) : null
  const dismiss = () => api.emit({ type: 'dismiss' })
  return (
      <Dialog
        testId="invite-dialog"
        hue={pv?.hue ?? 'none'}
        lead={lead}
        title={title}
        byline={byline}
        error={refused && p.error ? t(p.error.key, p.error.vars) : null}
        footer={
          refused ? (
            <>
              {p.canSignOut ? (
                <Button onClick={() => api.emit({ type: 'sign-out' })}>{t('signIn.signOut')}</Button>
              ) : null}
              <Button variant="ink" data-autofocus onClick={dismiss}>
                {t('common.close')}
              </Button>
            </>
          ) : (
            <>
              <Button disabled={p.busy} onClick={dismiss} data-testid="invite-dismiss">
                {t('invite.dismiss')}
              </Button>
              <Button
                variant="space"
                keys={['return']}
                data-autofocus
                disabled={p.busy || p.previewLoading || !pv}
                data-testid="invite-accept"
                onClick={() => api.emit({ type: 'accept' })}
              >
                {p.busy ? t('invite.joining') : t('invite.accept')}
              </Button>
            </>
          )
        }
      >
        {refused ? null : (
          <>
            <DialogColumns
              columns={[
                {
                  label: (
                    <>
                      <Icon name="arrowRight" size={14} />
                      {t('invite.ifJoin')}
                    </>
                  ),
                  items: [t('invite.ifJoin.1'), t('invite.ifJoin.2')],
                },
                {
                  label: (
                    <>
                      <Icon name="laptop" size={14} />
                      {t('invite.unchanged')}
                    </>
                  ),
                  items: [t('invite.unchanged.1'), t('invite.unchanged.2'), t('invite.unchanged.3')],
                },
              ]}
            />
            {p.email ? <DialogNote>{t('invite.as', { email: p.email })}</DialogNote> : null}
          </>
        )}
      </Dialog>
  )
}
