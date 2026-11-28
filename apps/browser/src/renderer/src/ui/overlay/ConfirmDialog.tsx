import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { useOverlayT } from './text'

/** The generic `confirm` surface: a dialog (DESIGN.md 5.5) with a title, the subject and one sentence. */
export function ConfirmDialog() {
  const t = useOverlayT()
  const api = useOverlaySurface('confirm')
  const p = api.props
  return (
    <Dialog
      role="alertdialog"
      title={t(p.title.key, p.title.vars)}
      footer={
        <>
          <Button onClick={() => api.dismiss('closed')}>{t('common.cancel')}</Button>
          <Button
            variant={p.destructive ? 'ink' : 'space'}
            data-testid="confirm-ok"
            data-autofocus
            onClick={() => api.resolve(true)}
          >
            {t(p.confirm.key, p.confirm.vars)}
          </Button>
        </>
      }
    >
      {p.subject ? (
        <p className="dialog-lede">
          <b>{p.subject}</b>
        </p>
      ) : null}
      <p className="dialog-lede">{t(p.body.key, p.body.vars)}</p>
    </Dialog>
  )
}
