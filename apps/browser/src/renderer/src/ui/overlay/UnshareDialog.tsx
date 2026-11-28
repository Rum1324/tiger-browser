import { useNow } from '../../app/useNow'
import type { UnshareProps } from '../../features/unshare'
import { formatWhen } from '../../lib/format'
import { useOverlaySurface } from '../../overlay/OverlayRoot'
import { Button } from '../components/Button'
import { Byline } from '../components/Byline'
import { Dialog, DialogColumns, DialogNote } from '../components/Dialog'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { useOverlayLocale, useOverlayT } from './text'

/**
 * 「共有を解除」 (DESIGN.md U-M9, shot 11): the item named with its byline, then two columns, 消えるもの
 * and 残るもの, and one sentence on what cannot be taken back. The confirm button is ink with the
 * unshare glyph (destructive acts are ink, never a hue: 2.3 rule 6).
 */
export function UnshareDialog() {
  const t = useOverlayT()
  const locale = useOverlayLocale()
  const now = useNow()
  const api = useOverlaySurface('unshare')
  const p = api.props as UnshareProps
  const versions =
    p.versionCount <= 1
      ? t('unshare.gone.v1')
      : p.versionCount === 2
        ? t('unshare.gone.v2')
        : t('unshare.gone.vn', { count: p.versionCount })
  const origin =
    p.sourceType === 'web' || p.sourceType === 'other'
      ? t('unshare.kept.page')
      : t('unshare.kept.source', { source: t(`source.${p.sourceType}`) })
  return (
    <Dialog
      role="alertdialog"
      hue={p.space.hue}
      title={t('unshare.title', { title: p.title })}
      byline={
        <>
          <Seal size={16} hue={p.space.hue} char={sealChar(p.space.name)} />
          <Byline
            parts={[
              p.space.name,
              p.sharedBy,
              t('byline.version', { version: p.version }),
              formatWhen(p.updatedAt, now, locale),
            ]}
          />
        </>
      }
      error={p.error ? t(p.error.key, p.error.vars) : null}
      footer={
        <>
          <Button disabled={p.busy} onClick={() => api.emit({ type: 'cancel' })}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="ink"
            icon="uncross"
            disabled={p.busy}
            data-testid="unshare-confirm"
            onClick={() => api.emit({ type: 'confirm' })}
          >
            {p.busy ? t('unshare.busy') : t('ledger.unshare')}
          </Button>
        </>
      }
    >
      <DialogColumns
        columns={[
          {
            label: (
              <>
                <Icon name="trash" size={14} />
                {t('unshare.gone')}
              </>
            ),
            items: [versions, t('unshare.gone.search'), t('unshare.gone.quotes')],
          },
          {
            label: (
              <>
                <Icon name="keep" size={14} />
                {t('unshare.kept')}
              </>
            ),
            items: [t('unshare.kept.ledger'), t('unshare.kept.numbers'), origin],
          },
        ]}
      />
      <DialogNote>{t('unshare.note')}</DialogNote>
    </Dialog>
  )
}
