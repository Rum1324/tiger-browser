import { useLocale, useT } from '../../app/context'
import { useSurface } from '../../app/surface'
import { useNow } from '../../app/useNow'
import { useItemDetail } from '../../features/item'
import { formatWhen } from '../../lib/format'
import { Avatar } from '../components/Avatar'
import { Button, LinkButton } from '../components/Button'
import { Byline } from '../components/Byline'
import { MdBox } from '../components/MdBox'
import { Seal } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { itemOnlyKey } from '../overlay/sheet-parts'
import { sourceIcon, sourceLabelKey } from '../source'

/**
 * A shared item (DESIGN.md 10.12, 11.17; shot 21): what the Space holds, exactly as members and the
 * AI read it, its versions, who can read it, and unshare. Drawn in the page card with the closed
 * ring. Earlier versions are not buttons: their text cannot be fetched (DESIGN.md 14).
 */
export function ItemDetail() {
  const { surface } = useSurface()
  const itemId = surface.name === 'item' ? surface.itemId : ''
  return itemId ? <ItemDetailFor itemId={itemId} /> : null
}

function ItemDetailFor({ itemId }: { itemId: string }) {
  const t = useT()
  const locale = useLocale()
  const now = useNow()
  const v = useItemDetail(itemId)
  const item = v.item
  const detail = v.detail
  const when = (iso: string) => formatWhen(iso, now, locale)

  if (v.load === 'gone')
    return (
      <div className="itemd itemd--gone">
        <section className="itemd-main">
          <p className="crumb">
            <LinkButton onClick={v.toLedger}>{t('home.ledger')}</LinkButton>
            <Icon name="chevRight" size={12} />
            <span>{t('item.crumb')}</span>
          </p>
          <header className="itemd-head">
            <span className="itemd-ico">
              <Icon name={sourceIcon(item?.sourceType ?? 'web')} size={20} />
            </span>
            <div>
              <h1>{item?.title ?? ''}</h1>
              <span className="byline">{t('item.goneNote')}</span>
            </div>
          </header>
          <p className="itemd-gone">{t('item.gone')}</p>
          <div className="foot-btns foot-btns--start">
            <Button onClick={v.toLedger} data-autofocus>
              {t('item.backToLedger')}
            </Button>
          </div>
        </section>
      </div>
    )

  const lines = detail ? detail.markdown.split('\n').length : 0
  return (
    <div className="itemd" data-testid="item-detail">
      <section className="itemd-main" aria-labelledby="item-title">
        <p className="crumb">
          <LinkButton onClick={v.toLedger}>{t('home.ledger')}</LinkButton>
          <Icon name="chevRight" size={12} />
          <span>{t('item.crumb')}</span>
        </p>
        <header className="itemd-head">
          <span className="itemd-ico">
            <Icon name={sourceIcon(item?.sourceType ?? 'web')} size={20} />
          </span>
          <div>
            <h1 id="item-title">{item?.title ?? ''}</h1>
            {item ? (
              <Byline
                parts={[
                  t(sourceLabelKey(item.sourceType)),
                  item.sharedBy.name,
                  t('byline.version', { version: item.currentVersion.number }),
                  when(item.updatedAt),
                ]}
              />
            ) : null}
          </div>
        </header>
        {item?.status === 'indexing' ? (
          <p className="itemd-status">
            <i className="itemd-dot" aria-hidden="true" />
            {t('item.indexing')}
          </p>
        ) : item?.status === 'failed' ? (
          <p className="itemd-status">
            <Icon name="warn" size={14} />
            {t('item.failed')}
          </p>
        ) : null}
        <div className="itemd-cap">
          <h2>{t('item.heading')}</h2>
          {detail ? (
            <p className="sheet-sub">
              <Byline
                parts={[
                  t('sheet.lines', { lines: lines.toLocaleString() }),
                  t('share.chars', { count: detail.currentVersion.charCount.toLocaleString() }),
                  t('sheet.readBy', { extractor: detail.extractor }),
                  t('byline.version', { version: detail.currentVersion.number }),
                ]}
              />
            </p>
          ) : null}
        </div>
        {detail ? (
          <MdBox markdown={detail.markdown} label={t('item.heading')} />
        ) : (
          <div className="md md--state" aria-busy={v.load === 'loading'}>
            {v.load === 'error' ? (
              <div className="sheet-error" role="alert">
                <Icon name="warn" size={16} />
                <p>{t('item.loadFailed')}</p>
                <Button size="sm" icon="retry" onClick={v.retry}>
                  {t('common.retry')}
                </Button>
              </div>
            ) : null}
          </div>
        )}
        <p className="omit">
          <Icon name="eyeOff" size={14} />
          <span>{t(itemOnlyKey(item?.sourceType ?? 'google-doc'))}</span>
        </p>
      </section>
      <aside className="itemd-side">
        <section className="side-sec">
          <h3 className="field-label">{t('item.source')}</h3>
          <p className="side-url">{item?.url ?? ''}</p>
          <Button size="sm" className="side-go" onClick={v.openPage} disabled={!item}>
            {t('ledger.open')}
            <Icon name="arrowRight" size={14} />
          </Button>
        </section>
        <section className="side-sec">
          <h3 className="field-label">{t('item.versions')}</h3>
          <ol className="vers">
            {v.versions.map((ver) => {
              const on = ver.number === item?.currentVersion.number
              return (
                <li
                  key={ver.id}
                  className={on ? 'ver is-on' : 'ver'}
                  aria-current={on ? 'true' : undefined}
                >
                  <span className="ver-n">{t('byline.version', { version: ver.number })}</span>
                  <span className="ver-at">{when(ver.capturedAt)}</span>
                  <span className="ver-by">{ver.capturedBy.name}</span>
                  <span className="ver-c">
                    {t('share.chars', { count: ver.charCount.toLocaleString() })}
                  </span>
                </li>
              )
            })}
          </ol>
          <p className="side-note">{t('item.versionsNote')}</p>
        </section>
        <section className="side-sec">
          <h3 className="field-label">{t('share.readers')}</h3>
          <ul className="whos">
            {(v.audience.readers ?? []).map((r) => (
              <li className="who" key={r.id}>
                <Avatar name={r.name} avatarUrl={r.avatarUrl} size={20} me={r.me} decorative />
                <span className="who-name">{r.name}</span>
                <span className="who-note">
                  {t(
                    r.id === item?.sharedBy.id
                      ? 'item.sharer'
                      : r.role === 'owner'
                        ? 'members.owner'
                        : 'members.member',
                  )}
                </span>
              </li>
            ))}
            <li className="who">
              <Seal size={20} ai />
              <span className="who-name">{t('share.server')}</span>
              <span className="who-note">{t('share.server.note')}</span>
            </li>
            {v.audience.companies.length ? (
              <li className="who">
                <span className="who-glyph">
                  <Icon name="exportOut" />
                </span>
                <span className="who-name">{v.audience.companies.join('・')}</span>
                <span className="who-note">{t('share.providers.note')}</span>
              </li>
            ) : null}
          </ul>
        </section>
        <footer className="sheet-foot">
          {v.canUnshare ? (
            <>
              <p className="foot-note">{t('item.unshareNote')}</p>
              <div className="foot-btns foot-btns--start">
                <Button
                  icon="uncross"
                  data-testid="item-unshare"
                  onClick={() => void v.unshare()}
                  disabled={!item}
                >
                  {t('sharedMenu.unshare')}
                </Button>
              </div>
            </>
          ) : (
            <p className="foot-note">{t('item.unshareWho')}</p>
          )}
        </footer>
      </aside>
    </div>
  )
}
