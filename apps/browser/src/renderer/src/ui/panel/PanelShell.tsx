import type { ReactNode } from 'react'
import { useT } from '../../app/context'
import { useShareThread } from '../../features/share-thread'
import { useSpaces } from '../../features/spaces'
import { useAskPanel } from '../../features/threads'
import { AskPanelPlaceholder } from '../../screens/placeholders'
import { IconButton, LinkButton } from '../components/Button'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'

/**
 * The ask panel's shell (DESIGN.md 5.4): the 44 px header (title, the Space's seal and name, close)
 * and the visibility line, over a body. The body is the thread, the ledger and the composer; until
 * their designed components exist it is the foundation's placeholder.
 */
export function PanelShell({ children }: { children?: ReactNode }) {
  const t = useT()
  const ask = useAskPanel()
  const { current: space } = useSpaces()
  const shareThread = useShareThread()
  return (
    <div className="panel" data-testid="panel">
      <header className="panel-head">
        <h2 className="panel-title">{t('ask.open')}</h2>
        {space ? (
          <span className="scope">
            <Seal size={20} hue={space.hue} char={sealChar(space.name)} />
            {space.name}
          </span>
        ) : null}
        <span className="grow" />
        <IconButton icon="close" paper label={t('ask.close')} onClick={() => ask.setOpen(false)} />
      </header>
      <div className="panel-note">
        <Icon name="person" size={14} />
        {t('ask.private')}
        <LinkButton onClick={() => void shareThread.present()}>
          {t('ask.shareThreadShort')}
        </LinkButton>
      </div>
      <div className="panel-body">{children ?? <AskPanelPlaceholder />}</div>
    </div>
  )
}
