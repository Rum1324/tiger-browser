import type { ReactNode } from 'react'
import { useT } from '../../app/context'
import { useServerConnection } from '../../features/connection'
import { useShareThread } from '../../features/share-thread'
import { useSpaces } from '../../features/spaces'
import { useAskPanel } from '../../features/threads'
import { Button, IconButton, LinkButton } from '../components/Button'
import { Seal, sealChar } from '../components/Seal'
import { Icon } from '../icons/Icon'
import { AskPanelBody } from './AskPanel'

/**
 * The ask panel's shell (DESIGN.md 5.4): the 44 px header (title, the Space's seal and name,
 * 「新しい質問」, close) and the visibility line, over the body: the thread, the ledger, the composer.
 */
export function PanelShell({ children }: { children?: ReactNode }) {
  const t = useT()
  const ask = useAskPanel()
  const { current: space } = useSpaces()
  const shareThread = useShareThread()
  const conn = useServerConnection()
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
        <Button size="sm" variant="quiet" disabled={!ask.canStartNew} onClick={ask.startNew}>
          {t('ask.new')}
        </Button>
        <IconButton
          icon="close"
          paper
          label={t('ask.close')}
          data-testid="panel-close"
          onClick={() => ask.setOpen(false)}
        />
      </header>
      {conn.down ? (
        <div className="panel-note panel-note--conn" role="status">
          <Icon name="offline" size={14} />
          {t('connection.panel')}
        </div>
      ) : null}
      <div className="panel-note">
        <Icon name="person" size={14} />
        <span>{t('ask.private')}</span>
        <LinkButton data-testid="share-thread-begin" onClick={() => void shareThread.present()}>
          {t('ask.shareThreadShort')}
        </LinkButton>
      </div>
      <div className="panel-body">{children ?? <AskPanelBody />}</div>
    </div>
  )
}
