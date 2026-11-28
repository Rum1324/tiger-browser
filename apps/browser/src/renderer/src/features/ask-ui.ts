import { createStore, type WritableStore } from '../lib/store'
import type { ExportStatus } from './export'

/**
 * UI-only state of the ask panel that outlives a render: whether the ledger ("what the AI will
 * read") is folded, and the outcome of the last export with the answer it belongs to (DESIGN.md
 * 10.9: it stays until the panel closes or another export starts).
 */
export interface AskUiState {
  ledgerFolded: boolean
  exportStatus: ExportStatus
  /** The answer the export status belongs to. */
  exportMessageId: string | null
}

export type AskUiModel = WritableStore<AskUiState>

export function createAskUi(): AskUiModel {
  return createStore<AskUiState>({
    ledgerFolded: false,
    exportStatus: { state: 'idle' },
    exportMessageId: null,
  })
}
