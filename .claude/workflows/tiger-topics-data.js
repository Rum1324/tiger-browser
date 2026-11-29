export const meta = {
  name: 'tiger-topics-data',
  description: 'Data layer for topics, the shared document with per-block provenance, push proposals and /btw: server, a privacy review of it, then the client stores. No UI.',
  phases: [
    { title: 'Server: document', detail: 'contract wiring, migration, topics, document changes, history, purge, realtime (opus)' },
    { title: 'Server: pushes and asides', detail: 'proposal drafting and approval, /btw, the document in conversation prompts (opus)' },
    { title: 'Privacy review', detail: 'adversarial check of the server against the invariants, with fixes and tests (opus)' },
    { title: 'Client', detail: 'stores and controllers in @tiger/client, ja/en strings, tests against the in-process server (opus)' },
  ],
}

const REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'Each claim labeled verified / documented / inferred / unknown.' },
    built: { type: 'array', items: { type: 'string' }, description: 'What exists now, with file paths.' },
    rules: {
      type: 'array',
      description: 'One entry per rule in the brief: how it is enforced and which test proves it.',
      items: {
        type: 'object',
        properties: { rule: { type: 'string' }, enforced_by: { type: 'string' }, test: { type: 'string' }, status: { type: 'string', enum: ['proven', 'enforced-untested', 'not-done'] } },
        required: ['rule', 'enforced_by', 'test', 'status'],
      },
    },
    checks: { type: 'string', description: 'Exact commands run and their pass/fail counts.' },
    for_next: { type: 'string', description: 'What the next agent must know: names, files, conventions, deviations from the brief and why.' },
    not_done: { type: 'array', items: { type: 'string' } },
    risks: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'built', 'rules', 'checks', 'for_next', 'not_done', 'risks'],
}

const COMMON = `
You are working in /home/user/tiger-browser (pnpm monorepo, TypeScript strict). CLAUDE.md is binding; read it.
Read first: docs/HANDOFF.md section 11 (the founder's decisions of 2026-11-28 and 29) and packages/shared/src/topics.ts
(the contract for this work, written by the orchestrator; its doc comments are requirements).

The product is becoming document-first. A topic is: a tab group on each member's machine, one shared document every
member of the Space reads, and the conversations that feed it. A conversation is private to its member; its key points
reach the document only when that member approves a push (a list of DocOp). "/btw" is a private question about one
block of the document. This run builds the data layer only. Do not design or build UI.

Ground rules:
- Never run git commit, push, checkout, stash, reset or clean. The orchestrator owns git.
- Dependency installs: flock /tmp/tiger-pnpm.lock pnpm <args>. Prefer no new dependencies.
- Do not build apps/browser and do not run its e2e suite. You may run its typecheck and unit tests.
- Postgres: pg_ctlcluster 16 main start if it is down; test database per apps/server/scripts/dev-db.sh.
- The Anthropic key for live tests is in /root/.config/tiger/secrets.env (set -a; . that file; set +a). Never print it,
  log it or write it anywhere. Live tests must skip cleanly without it, like the existing ones.
- A rule is done when a test proves it. Report failures and things you did not do as plainly as successes.
- If the brief conflicts with what you find in the code, keep the invariant, choose the smaller change, and say so in for_next.
`

const SERVER = `${COMMON}
YOUR JOB: wire the contract and build the server side. You are the only writer of packages/shared during this run.

1. Contract wiring (packages/shared)
- Thread gains the four fields described by ThreadTopicFields. domain.ts cannot import topics.ts (topics.ts imports
  domain.ts), so define the fields and AsideAnchor in domain.ts, re-export or remove the duplicates in topics.ts, and
  keep exactly one definition of each.
- Merge TOPIC_API_ERROR_CODES into API_ERROR_CODES, TOPIC_AUDIT_ACTIONS into AuditAction, TopicServerEvents into
  ServerEvent (one source of truth each, no copies). AuditEvent.target.type gains 'topic'.
- Add these routes to the route table in api.ts:
    listTopics        GET   /v1/spaces/:spaceId/topics                          query { status?: 'active' | 'archived' | 'all' }   -> TopicView[]
    createTopic       POST  /v1/spaces/:spaceId/topics                          body { title }                                     -> TopicView
    getTopic          GET   /v1/topics/:topicId                                                                                    -> TopicView
    updateTopic       PATCH /v1/topics/:topicId                                 body { title?, status? }                           -> TopicView
    markTopicOpened   POST  /v1/topics/:topicId/opened                          body { seenRevision }                              -> TopicView
    getTopicDoc       GET   /v1/topics/:topicId/doc                                                                                -> TopicDoc
    applyDocChange    POST  /v1/topics/:topicId/doc/changes                     body ApplyDocChangeBody                            -> TopicDoc
    listBlockHistory  GET   /v1/topics/:topicId/doc/blocks/:blockId/history                                                        -> DocBlockVersion[]
    purgeBlock        POST  /v1/topics/:topicId/doc/blocks/:blockId/purge                                                          -> TopicDoc
    askAboutBlock     POST  /v1/topics/:topicId/doc/blocks/:blockId/asides      body AskAboutBlockBody                             -> { thread, message, assistantMessage }
    proposePush       POST  /v1/threads/:threadId/proposals                     body ProposePushBody                               -> PushProposal
    listProposals     GET   /v1/topics/:topicId/proposals                       query { status? }                                  -> PushProposal[] (the caller's own)
    getProposal       GET   /v1/proposals/:proposalId                                                                              -> PushProposal
    resolveProposal   POST  /v1/proposals/:proposalId/resolve                   body ResolveProposalBody                           -> { proposal, doc: TopicDoc | null }
  Threads: createThread accepts an optional topicId; listThreads accepts topicId, status and kind filters and by default
  leaves out asides and archived threads; a PATCH on a thread sets topicId (or null), status and title (extend the
  existing route if there is one).
- packages/shared/src/doc-ops.ts: a pure function, no zod and no I/O, that plans a change:
  planDocChange(current blocks in order with their revisions, baseRevision, ops) -> either the resulting order (new
  blocks as placeholders the caller fills with ids) plus which blocks are written and removed, or a refusal with the
  code (doc_conflict, block_not_found, doc_too_large) and the block concerned. The server uses it as the authority and
  the client will use the same function for the push preview, so preview and result cannot differ. Unit-test it,
  including ops that depend on each other inside one change (insert after a block replaced in the same change; any op
  naming a block deleted earlier in the same change is refused).

2. Storage (a new migration in apps/server/migrations, plain SQL, UUIDv7 ids, like the existing ones)
Topics; each member's topic state; the document's current blocks with order; every earlier version of every block;
push proposals; the new thread columns. Deleting a Space removes all of it.

3. Rules. Each needs a test that would fail if the rule were broken.
 R1  A topic and its document are readable by members of its Space and by nobody else.
 R2  A proposal is readable by its member only; everyone else gets the same not-found as for a missing id.
 R3  An aside thread is private to its asker and is not listed among a topic's conversations.
 R4  resolve/apply applies the ops in the request body, never the stored draft, and stores what was applied.
     Provenance of the blocks it writes: author = caller, origin 'ai', model = the proposal's, originThreadId = the
     proposal's thread.
 R5  applyDocChange writes author = caller, origin 'human', model null, originThreadId null.
 R6  Sources are validated on every write: with itemId set, the item must be shared in the same Space right now and
     itemVersionId must belong to it; with itemId null the source is a link only. The server never turns a link into an
     item and never stores page content for it.
 R7  A change is all-or-nothing and serialised per topic (lock the topic row). Each change raises the revision by one,
     keeps replaced and deleted text as versions, emits doc.changed to the Space's subscribers and an audit event that
     carries no document text.
 R8  Conflicts follow planDocChange and return doc_conflict; nothing is written.
 R9  purgeBlock is allowed to the author of the block's current text and to the Space owner. After it, the block's
     text, sources and backing exist nowhere in the database: not in versions, not in stored proposal ops, not in any
     log table. A tombstone and a doc.block_purged audit event remain. Prove it by planting a sentinel string and
     scanning every table that could hold it.
 R10 An archived topic is read-only: changes, proposals and asides are refused with topic_archived.
 R11 Drafting a proposal reads only: the proposer's own thread, the current document, and items shared in the Space.
     The model must return strict JSON (a summary and ops; each new block has markdown, sources chosen from a numbered
     list the prompt provides, and a backing note of at most MAX_BACKING_CHARS that states the reasoning and evidence
     without quoting private page text at length). Validate with the zod schemas and planDocChange; retry once on
     invalid output; then status failed with ai_failed. Empty ops are valid. It is asynchronous: the route returns the
     proposal as drafting and proposal.updated goes to the proposer alone when it settles. A draft interrupted by a
     restart becomes failed with ai_interrupted (see how background.ts recovers streaming messages). Token budgets and
     reservations follow the existing chat calls.
 R12 An aside answers from: the anchored block (current text, and the text at the anchor's revision when it differs),
     its backing note, its sources (content of the shared items among them), the whole document, and the usual Space
     retrieval for the question. It reads no thread except the aside itself. Prove it: put a sentinel in the block
     author's private thread and assert the prompt the model receives for the aside does not contain it.
 R13 A conversation that has a topicId gets the topic's current document in its prompt, ahead of retrieved passages.
     Document text is not citable with [n] yet; do not invent a citation scheme for it.
 R14 markTopicOpened changes only the caller's own state and emits nothing to anyone else.
 R15 When an item is unshared, sources that pointed at it keep their link and lose itemId and itemVersionId.
 R16 When a member is removed from a Space: follow what the code already does for that member's shared items and
     private threads, apply the same to their blocks, proposals, asides and topic state, and say which in for_next.

4. Tests and checks
Integration tests for R1 to R16 with the mock model (make the prompt it received inspectable through the existing
seams if it is not already). One live Anthropic test for proposal drafting that skips without the key. Then run and
report with counts: pnpm -r typecheck; the test suites of packages/shared, packages/llm, packages/extract,
packages/client, apps/server; the unit tests of apps/browser. If the contract merge breaks an exhaustive map elsewhere
(for example labels per AuditAction or per error code in packages/client or the renderer), add the missing entries in
Japanese and English and nothing else.
`

const reviewPrompt = (server) => `${COMMON}
YOUR JOB: try to break the server work described below, then fix what you break. You did not write it; do not trust its
report. You may edit apps/server and packages/shared (and add missing dictionary entries elsewhere if a compile demands it).

The rules it had to satisfy are R1 to R16:
${SERVER.split('3. Rules.')[1].split('4. Tests and checks')[0]}

What its author reported:
${JSON.stringify(server ?? { note: 'no report: the server agent was interrupted; work from the files on disk' }, null, 1)}

Method:
1. Read the migration, the services, the routes and the tests. For each rule, find the code path that enforces it and
   look for a second path that skips it: another route that returns the same rows, a realtime event that carries more
   than the route does, a list endpoint without the filter, an error message that echoes private text, a log line.
2. Attack in tests, as a second member of the Space and as a non-member: read another member's proposal, their aside,
   their private thread through originThreadId, the draft ops over the websocket; apply a proposal that is not yours;
   write a source naming an item of another Space; purge someone else's block; change an archived topic; race two
   changes on one topic; send ops that name a block twice.
3. Check what the model is given: for an aside and for a draft, assert on the exact prompt that it holds nothing from
   any thread it must not read, and that screen-context or page-attachment text of the proposer is not copied into
   places other members can read except through the ops the member approves.
4. Check purge the hard way: dump every text and json column of every table for the sentinel.
5. Fix every hole you find and add the test that failed before the fix. Do not rewrite working code for style.
Finish by running pnpm -r typecheck and the suites of packages/shared, packages/client and apps/server, with counts.
In rules[], report each rule with the status you can now vouch for.
`

const clientPrompt = (server, review) => `${COMMON}
YOUR JOB: everything the UI will need below the pixels for topics, the shared document, pushes and /btw, in
packages/client (@tiger/client). No React, no Electron, no UI. Follow the patterns already in that package (stores,
controllers, the typed API client, the realtime client, the ja/en dictionaries) and reuse the thread streaming machinery.

The server and contract are done. Their authors reported:
${JSON.stringify({ server: server ?? 'no report: read apps/server and packages/shared', review: review ?? 'no report' }, null, 1)}

Build:
- Topics per Space: the list sorted by the caller's lastOpenedAt, most recent first (never-opened topics after, by
  docUpdatedAt); an unread flag (docRevision greater than seenRevision); create, rename, archive, restore; markOpened
  (coalesced so that reading does not send a request per scroll); topic.upserted merges the shared facts and keeps the
  caller's own state.
- The document of a topic: load; apply doc.changed by rebuilding from order and written; refetch when a revision was
  missed; typed edits (replace a block, insert after a block, delete a block) through applyDocChange, applied when the
  server answers, with doc_conflict surfaced as a state the UI can show next to the block; block history; purge.
- The push flow as a state machine a view can render without logic of its own: propose -> drafting -> ready with a
  preview -> the member edits (drop an op, edit a block's text or backing note, drop a source) -> apply or reject ->
  conflict -> draft again. The preview is computed with planDocChange from @tiger/shared so that what the member
  approves is what the server writes. Every source with itemId null is flagged: approving makes that link visible to
  the Space. An empty draft is its own state ("nothing new to push"). Failure states carry the error code.
- /btw: ask about a block and stream the answer; continue an aside; the caller's asides for a block.
- Threads: filter by topic, archive and restore, move a thread into a topic.
- Japanese and English strings for every state, action and error code above. Japanese is the primary market: write
  it as a careful Japanese product writer would, not as a translation.
Tests run against the in-process server from @tiger/server/testing and cover each flow, including two members on one
topic receiving each other's changes, a conflict, a purge seen by the other member, and a draft that fails.
Finish with pnpm -r typecheck and the suites of packages/client, packages/shared and apps/server, with counts.
`

const PART1 = `
SCOPE OF THIS RUN: part 1 of 2. Do sections 1 and 2 in full, with one exception: do not add the five routes
proposePush, listProposals, getProposal, resolveProposal and askAboutBlock to the route table and do not stub them;
part 2 adds them. The migration is complete in this part, including the proposals table and the thread columns, so
part 2 needs no second migration. Rules in this part: R1, R5, R6, R7, R8, R9 (for block versions and any log; write the
purge and its sentinel test so that part 2 can add stored proposal ops to both), R10 for changes, R14, R15, R16.
Rules R2, R3, R4, R11, R12 and R13 belong to part 2. Section 4's checks apply to what you built.
`
const part2 = (a) => `
SCOPE OF THIS RUN: part 2 of 2. Part 1 is on disk. Read its code before writing. Its author reported:
${JSON.stringify(a ?? { note: 'no report: part 1 was interrupted; establish from the files and tests what exists, finish what is missing of part 1 first' }, null, 1)}
Build what it left: the five routes proposePush, listProposals, getProposal, resolveProposal and askAboutBlock, and
rules R2, R3, R4, R11, R12, R13, plus R9 and R10 extended to proposals and asides. Do not redo part 1; if you find a
defect in it, fix it and say so. Section 4's checks apply to the whole server.
`

// args.until: 'server' stops after the two server parts (used when the weekly usage window is nearly spent);
// anything else runs the privacy review and the client as well. Resuming with a different value replays the cache.
const until = (args && args.until) || 'client'

const partA = await agent(SERVER + PART1, { label: 'data:server-doc', phase: 'Server: document', model: 'opus', schema: REPORT })
const partB = await agent(SERVER + part2(partA), { label: 'data:server-push', phase: 'Server: pushes and asides', model: 'opus', schema: REPORT })
const server = { document: partA, pushes: partB }
if (until === 'server') {
  log('Stopping after the server parts as asked; the privacy review and the client have not run.')
  return { server, review: null, client: null }
}

phase('Privacy review')
const review = await agent(reviewPrompt(server), { label: 'data:privacy-review', phase: 'Privacy review', model: 'opus', schema: REPORT })

phase('Client')
const client = await agent(clientPrompt(server, review), { label: 'data:client', phase: 'Client', model: 'opus', schema: REPORT })

return { server, review, client }
