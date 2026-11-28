import { type KeyboardEvent, type ReactNode, type RefObject, useId } from 'react'
import { useT } from '../../app/context'
import { Button } from '../components/Button'
import { Keys } from '../components/Keys'
import { Icon } from '../icons/Icon'

export interface ComposerProps {
  value: string
  onChange(text: string): void
  placeholder: string
  /** The field cannot be typed into (a sheet decides, the budget is used up). */
  disabled?: boolean
  /** Attach chips above the text. */
  chips?: ReactNode
  /** The model control: label and opener; omitted where no model answers. */
  model?: { label: string; open?: boolean; onOpen(): void } | null
  /** The send control's label: 「Anthropicに送信」, 「投稿」. */
  sendLabel: string
  canSend: boolean
  /** Drawn ready although the field may be empty (an empty send does nothing). */
  armed?: boolean
  onSend(): void
  /** An answer streams: the send control becomes 「止める」. */
  streaming?: boolean
  canStop?: boolean
  onStop?(): void
  /** A sentence under the composer: why sending is off, or a send that failed. */
  note?: ReactNode
  inputRef?: RefObject<HTMLTextAreaElement | null>
  label: string
}

/**
 * The composer (DESIGN.md 5.4): attach chips, the text (min 24 px, grows), then the foot: the model
 * button at the left, send at the right. No ring when focused, only the caret. ↵ sends, ⇧↵ breaks
 * the line; nothing is sent while an input method is composing.
 */
export function Composer({
  value,
  onChange,
  placeholder,
  disabled,
  chips,
  model,
  sendLabel,
  canSend,
  armed = canSend,
  onSend,
  streaming,
  canStop,
  onStop,
  note,
  inputRef,
  label,
}: ComposerProps) {
  const t = useT()
  const noteId = useId()
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    if (canSend && !streaming) onSend()
  }
  return (
    <>
      {note ? (
        <p className="composer-note" id={noteId} role="status">
          {note}
        </p>
      ) : null}
      <div className={disabled ? 'composer is-disabled' : 'composer'}>
        {chips}
        <textarea
          ref={inputRef}
          className="composer-input"
          data-testid="question"
          value={value}
          rows={1}
          placeholder={placeholder}
          aria-label={label}
          aria-describedby={note ? noteId : undefined}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="composer-foot">
          {model ? (
            <button
              type="button"
              className={model.open ? 'model-btn is-open' : 'model-btn'}
              aria-haspopup="menu"
              aria-expanded={!!model.open}
              aria-label={t('models.menuLabel')}
              data-overlay-anchor="model"
              data-testid="model-button"
              onClick={model.onOpen}
            >
              {model.label}
              <Icon name="chevDown" size={14} />
            </button>
          ) : null}
          {streaming ? (
            <Button
              size="sm"
              variant="line"
              className="send"
              icon="stop"
              data-testid="stop"
              disabled={!canStop}
              onClick={onStop}
            >
              {t('ask.stop')}
            </Button>
          ) : (
            <button
              type="button"
              className="btn btn--sm btn--ink send"
              data-testid="ask"
              disabled={!armed}
              onClick={onSend}
            >
              {sendLabel}
              {armed ? <Keys keys={['return']} /> : null}
            </button>
          )}
        </div>
      </div>
    </>
  )
}
