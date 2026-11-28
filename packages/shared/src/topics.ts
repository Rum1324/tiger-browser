import { z } from 'zod'
import { Id, IsoDate, MessageErrorCode, ModelRef, SourceType, UserRef } from './domain'

/**
 * Topics: the unit a member works in. One topic is a tab group on each member's machine, one shared
 * document every member of the Space reads, and the conversations that feed that document.
 *
 * What is shared and what is not (invariant 1):
 * - A topic's title and its document are visible to the Space.
 * - Tabs, tab groups that are not topics, and conversations stay with their member. A tab group exists
 *   only on the member's machine until that member makes it a topic; the title they confirm is all that
 *   is shared by that act.
 * - Text reaches the document by one of two explicit acts: the member types it, or the member approves
 *   a push. The push preview renders a `DocOp[]`, and the server applies exactly the `DocOp[]` the
 *   client sends back with the approval, never a draft the member has not seen.
 */

// ── Limits ──────────────────────────────────────────────────────────────────

export const MAX_DOC_BLOCKS = 400
export const MAX_BLOCK_CHARS = 8_000
export const MAX_BACKING_CHARS = 1_200
export const MAX_BLOCK_SOURCES = 20
export const MAX_OPS_PER_CHANGE = 60
export const MAX_ASIDE_QUESTION_CHARS = 4_000

// ── Topics ──────────────────────────────────────────────────────────────────

export const TopicStatus = z.enum(['active', 'archived'])
export type TopicStatus = z.infer<typeof TopicStatus>

/** The facts every member of the Space sees. Realtime events carry this shape. */
export const Topic = z.object({
  id: Id,
  spaceId: Id,
  title: z.string().min(1).max(120),
  status: TopicStatus,
  createdBy: UserRef,
  createdAt: IsoDate,
  /** Revision of the document; 0 while it is empty. */
  docRevision: z.number().int().nonnegative(),
  docUpdatedAt: IsoDate.nullable(),
  docUpdatedBy: UserRef.nullable(),
  blockCount: z.number().int().nonnegative(),
})
export type Topic = z.infer<typeof Topic>

/** The caller's own relation to a topic. Never sent to anyone else. */
export const TopicMemberState = z.object({
  /** The topic list sorts by this, most recent first. */
  lastOpenedAt: IsoDate.nullable(),
  /** The document revision the caller last had on screen; unread when `docRevision` is greater. */
  seenRevision: z.number().int().nonnegative(),
  /** The caller's proposals for this topic that are `drafting` or `ready`. */
  pendingProposals: z.number().int().nonnegative(),
})
export type TopicMemberState = z.infer<typeof TopicMemberState>

/** What REST returns: the shared facts plus the caller's own state. */
export const TopicView = Topic.extend({ mine: TopicMemberState })
export type TopicView = z.infer<typeof TopicView>

// ── The shared document ─────────────────────────────────────────────────────

/**
 * Something a block rests on. `itemId` is set when the source is an item shared in the Space. When it
 * is null the source is a page cited by link only: approving the push makes that link visible to the
 * Space, so the preview must show it as such.
 */
export const DocSource = z.object({
  itemId: Id.nullable(),
  itemVersionId: Id.nullable(),
  url: z.string().max(4_000),
  title: z.string().max(500),
  sourceType: SourceType,
})
export type DocSource = z.infer<typeof DocSource>

export const DocBlockOrigin = z.enum(['ai', 'human'])
export type DocBlockOrigin = z.infer<typeof DocBlockOrigin>

/**
 * One block of the document: a single top-level Markdown node (heading, paragraph, list, table, code
 * block or quote) with the provenance of the text as it stands.
 */
export const DocBlock = z.object({
  id: Id,
  markdown: z.string().min(1).max(MAX_BLOCK_CHARS),
  /** The member who typed it or approved the push that wrote it. */
  author: UserRef,
  /** `ai`: a model drafted it and `author` approved it. `human`: `author` typed it. */
  origin: DocBlockOrigin,
  model: ModelRef.nullable(),
  /**
   * The conversation it was pushed from. Only that conversation's owner can open it; to everyone else
   * it is an opaque id. Null for typed text.
   */
  originThreadId: Id.nullable(),
  sources: z.array(DocSource).max(MAX_BLOCK_SOURCES),
  /**
   * What the pushing agent left behind so the block can answer later questions: the reasoning and
   * evidence behind it, in the author's approved words. Visible to the Space on demand. A `/btw` about
   * this block answers from this, the block, its sources and the document; never from the author's
   * private conversation.
   */
  backing: z.string().max(MAX_BACKING_CHARS).nullable(),
  /** The document revision that wrote this text. */
  revision: z.number().int().positive(),
  updatedAt: IsoDate,
  /** How many earlier versions of this block are kept. */
  priorVersions: z.number().int().nonnegative(),
})
export type DocBlock = z.infer<typeof DocBlock>

export const TopicDoc = z.object({
  topicId: Id,
  spaceId: Id,
  revision: z.number().int().nonnegative(),
  blocks: z.array(DocBlock).max(MAX_DOC_BLOCKS),
  updatedAt: IsoDate.nullable(),
})
export type TopicDoc = z.infer<typeof TopicDoc>

/** One kept version of a block. `markdown` is empty and `purged` true after a purge. */
export const DocBlockVersion = z.object({
  blockId: Id,
  revision: z.number().int().positive(),
  markdown: z.string().max(MAX_BLOCK_CHARS),
  author: UserRef,
  origin: DocBlockOrigin,
  model: ModelRef.nullable(),
  sources: z.array(DocSource).max(MAX_BLOCK_SOURCES),
  at: IsoDate,
  /** What ended this version: a later text, a deletion, or nothing (it is the current one). */
  endedBy: z.enum(['replace', 'delete']).nullable(),
  purged: z.boolean(),
})
export type DocBlockVersion = z.infer<typeof DocBlockVersion>

// ── Changes ─────────────────────────────────────────────────────────────────

/** The content of a block being written. Provenance is filled in by the server. */
export const NewDocBlock = z.object({
  markdown: z.string().min(1).max(MAX_BLOCK_CHARS),
  sources: z.array(DocSource).max(MAX_BLOCK_SOURCES),
  backing: z.string().max(MAX_BACKING_CHARS).nullable(),
})
export type NewDocBlock = z.infer<typeof NewDocBlock>

/**
 * One edit to the document. A change is an ordered list of these, applied all or none.
 * - `insert` puts `blocks` in order after `afterBlockId`; null means the top of the document.
 * - `replace` writes new text into an existing block and keeps the old text as a version.
 * - `delete` removes a block from the document and keeps its text as a version.
 *
 * A change is refused with `doc_conflict` when a block it replaces or deletes was written after
 * `baseRevision`, or when a block it names no longer exists. Blocks it does not touch may have changed.
 */
export const DocOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('insert'),
    afterBlockId: Id.nullable(),
    blocks: z.array(NewDocBlock).min(1).max(40),
  }),
  z.object({ op: z.literal('replace'), blockId: Id, block: NewDocBlock }),
  z.object({ op: z.literal('delete'), blockId: Id }),
])
export type DocOp = z.infer<typeof DocOp>

export const DocOps = z.array(DocOp).min(1).max(MAX_OPS_PER_CHANGE)

/** Body of a typed edit. */
export const ApplyDocChangeBody = z.object({
  baseRevision: z.number().int().nonnegative(),
  ops: DocOps,
})
export type ApplyDocChangeBody = z.infer<typeof ApplyDocChangeBody>

// ── Push proposals ──────────────────────────────────────────────────────────

/**
 * `drafting`: the model is writing the change. `ready`: waiting for its member (an empty `ops` means
 * the model found nothing new to push). `applied`, `rejected`: resolved by its member. `failed`: the
 * model call failed; `errorCode` says how.
 */
export const ProposalStatus = z.enum(['drafting', 'ready', 'applied', 'rejected', 'failed'])
export type ProposalStatus = z.infer<typeof ProposalStatus>

/**
 * A change to a topic's document drafted from one private conversation. Visible to its member only
 * until applied; applying it is the explicit act that shares its content.
 */
export const PushProposal = z.object({
  id: Id,
  spaceId: Id,
  topicId: Id,
  threadId: Id,
  proposedBy: UserRef,
  model: ModelRef.nullable(),
  status: ProposalStatus,
  /** The document revision the draft was written against. */
  baseRevision: z.number().int().nonnegative(),
  ops: z.array(DocOp).max(MAX_OPS_PER_CHANGE),
  /** One line from the model on what the change does. */
  summary: z.string().max(300),
  errorCode: MessageErrorCode.nullable(),
  /** The document revision it produced, once applied. */
  appliedRevision: z.number().int().positive().nullable(),
  createdAt: IsoDate,
  resolvedAt: IsoDate.nullable(),
})
export type PushProposal = z.infer<typeof PushProposal>

export const ProposePushBody = z.object({
  topicId: Id,
  model: ModelRef,
  /** A steer from the member, e.g. "only the pricing decision". */
  instruction: z.string().max(1_000).optional(),
  /** Limit the push to these messages. Omitted: everything since the conversation's last applied push. */
  messageIds: z.array(Id).min(1).max(200).optional(),
})
export type ProposePushBody = z.infer<typeof ProposePushBody>

/**
 * On `apply` the client sends the ops the member had on screen, edited or not. The server applies
 * those and stores them on the proposal in place of the draft.
 */
export const ResolveProposalBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('apply'), ops: DocOps }),
  z.object({ action: z.literal('reject') }),
])
export type ResolveProposalBody = z.infer<typeof ResolveProposalBody>

// ── /btw: a private question about one block ────────────────────────────────

/** Where an aside is anchored: the block and the revision its asker was reading. */
export const AsideAnchor = z.object({
  topicId: Id,
  blockId: Id,
  revision: z.number().int().positive(),
})
export type AsideAnchor = z.infer<typeof AsideAnchor>

export const AskAboutBlockBody = z.object({
  question: z.string().min(1).max(MAX_ASIDE_QUESTION_CHARS),
  model: ModelRef,
  /** Continue an aside the caller already has on this block; omitted starts a new one. */
  threadId: Id.optional(),
})
export type AskAboutBlockBody = z.infer<typeof AskAboutBlockBody>

/**
 * Fields `Thread` gains with topics (to be folded into `Thread` in domain.ts):
 * - `topicId`: the topic the conversation belongs to; null while its tab group is not a topic.
 * - `status`: an archived conversation leaves the list and stays readable.
 * - `kind`: an `aside` is a `/btw`. It is private to its asker, is not listed among the topic's
 *   conversations, and carries `anchor`.
 */
export const ThreadTopicFields = z.object({
  topicId: Id.nullable(),
  status: z.enum(['active', 'archived']),
  kind: z.enum(['conversation', 'aside']),
  anchor: AsideAnchor.nullable(),
})
export type ThreadTopicFields = z.infer<typeof ThreadTopicFields>

// ── Realtime ────────────────────────────────────────────────────────────────

/**
 * Events to add to `ServerEvent`. `topic.*` and `doc.changed` go to every subscriber of the Space;
 * `proposal.updated` goes to its member only.
 *
 * `doc.changed` carries the blocks written by the change and the full block order after it, so a
 * client rebuilds the document without replaying ops. A client whose revision is not
 * `revision - 1` refetches the document instead.
 */
export const TopicServerEvents = [
  z.object({ type: z.literal('topic.upserted'), topic: Topic }),
  z.object({
    type: z.literal('doc.changed'),
    spaceId: Id,
    topicId: Id,
    revision: z.number().int().positive(),
    by: UserRef,
    at: IsoDate,
    written: z.array(DocBlock).max(MAX_DOC_BLOCKS),
    removedBlockIds: z.array(Id).max(MAX_DOC_BLOCKS),
    order: z.array(Id).max(MAX_DOC_BLOCKS),
  }),
  z.object({ type: z.literal('proposal.updated'), proposal: PushProposal }),
] as const

// ── Codes to merge into the existing lists ──────────────────────────────────

/** To add to `API_ERROR_CODES`. */
export const TOPIC_API_ERROR_CODES = [
  'topic_not_found',
  'topic_archived',
  'block_not_found',
  'doc_conflict',
  'doc_too_large',
  'proposal_not_found',
  'proposal_not_ready',
] as const

/** To add to `AuditAction`. `doc.block_purged` is the tombstone left when a block's text is erased. */
export const TOPIC_AUDIT_ACTIONS = [
  'topic.created',
  'topic.renamed',
  'topic.archived',
  'topic.restored',
  'doc.edited',
  'doc.pushed',
  'doc.block_purged',
] as const
