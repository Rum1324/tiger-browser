import { useOverlaySurface } from '../../overlay/OverlayRoot'
import type { MemberRemoveProps } from '../../overlay/surfaces'
import { Button } from '../components/Button'
import { Dialog, DialogColumns } from '../components/Dialog'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { useOverlayT } from './text'

/**
 * Remove a member from the Space, or leave it (16b; the component sheet's remove and leave
 * dialogs): できなくなること / 残るもの. Destructive, so the confirm button is ink (2.3 rule 6). It
 * stays open while the request runs and shows a refusal (`error.last_owner`) in place.
 */
export function MemberRemoveDialog() {
  const t = useOverlayT()
  const api = useOverlaySurface('member-remove')
  const p = api.props as MemberRemoveProps
  const self = p.name === null
  const who = p.name ?? ''
  return (
    <Dialog
      role="alertdialog"
      testId="member-remove-dialog"
      hue={p.space.hue}
      lead={<Seal size={40} hue={p.space.hue} char={sealChar(p.space.name)} />}
      title={
        self
          ? t('members.leaveTitle', { space: p.space.name })
          : t('members.removeTitle', { name: who })
      }
      byline={<span className="byline">{p.space.name}</span>}
      error={p.error ? t(p.error.key, p.error.vars) : null}
      footer={
        <>
          <Button disabled={p.busy} onClick={() => api.emit({ type: 'cancel' })}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="ink"
            icon="leave"
            data-autofocus
            disabled={p.busy}
            data-testid="member-remove-confirm"
            onClick={() => api.emit({ type: 'confirm' })}
          >
            {p.busy
              ? t('members.removing')
              : self
                ? t('members.leaveConfirm')
                : t('members.removeConfirm')}
          </Button>
        </>
      }
    >
      <DialogColumns
        columns={[
          {
            label: (
              <>
                <Icon name="minus" size={14} />
                {t('members.loses')}
              </>
            ),
            items: [
              t(self ? 'members.loses.read.self' : 'members.loses.read', { count: p.itemCount }),
              t(self ? 'members.loses.ask.self' : 'members.loses.ask'),
            ],
          },
          {
            label: (
              <>
                <Icon name="keep" size={14} />
                {t('members.keeps')}
              </>
            ),
            items: [
              self
                ? t('members.keeps.items.self', { n: p.theirItems })
                : t('members.keeps.items', { name: who, n: p.theirItems }),
              t(self ? 'members.keeps.log.self' : 'members.keeps.log'),
            ],
          },
        ]}
      />
    </Dialog>
  )
}
