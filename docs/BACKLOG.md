# Backlog

What the founder asked to keep, and open items found while building. Decisions live in `HANDOFF.md`
section 11; this file holds work that is not scheduled yet. Each claim is labelled **measured**,
**documented** (with its source), **inferred** or **unknown**.

## 1. Voice computer interface: control the browser at the speed of speech

Asked by the founder on 2026-11-29. This is the core of the Orb (`HANDOFF.md` section 11): a fast
decision model, run on the member's machine, turns speech into browser actions without a visible wait.
The founder named Jev as the model of this kind and its browser and desktop controllers as prior work.
Jev is hosted only, so Tiger needs an open-weights model that does the same job locally.

### What Jev is (documented; read on 2026-11-29)

- A classifier, not a text generator, made by TypeSafe AI. One call takes a `state` (free text) and a
  set of questions. Three question types: Choice (one of up to 255 options, with a probability per
  option), Score (ordered levels) and yes/no (a probability). It writes no text and does not plan.
  Source: https://browserbase.com/blog/what-is-jev
- Hosted API only (`api.typesafe.ai`); no page read says weights are published. Price for
  `jev-1.13.0`: $0.042 per million input tokens, output free. Same source.
- Speed: one sample response reports 163 ms for 442 input tokens (a single example, not a benchmark;
  same source). The author of jev-voice-browser measured 250 to 350 ms per request at 3,000 to 6,000
  input tokens on his own machine. Source: https://github.com/moritzkremb/jev-voice-browser
- Where it fails by design: typing content, search queries and URLs are copied from the transcript by
  code, never produced by Jev; multi-step goals need a planner model.
  Source: https://www.mindstudio.ai/blog/jev-judgment-model-browser-agents/

### How jev-voice-browser gets its speed (documented, from its README; MIT licence)

- It does not wait for the sentence to end. Each partial transcript, after a 200 ms debounce, is one
  request; at most two are in flight.
- The page is a list of at most 100 elements, 60 characters each, labelled `e01`…; no screenshot.
- One request asks about a dozen questions at once: intent (about 14 actions), target element,
  whether the utterance is a command at all, whether it is complete, whether the action is
  destructive, scroll amount, and which span of the transcript is the text to type.
- Code applies thresholds to the probabilities: act only when "is a command" and "is complete" pass;
  show numbered overlays when no target is clear; require a spoken confirmation for destructive clicks.
- Speech-to-text is the browser's Web Speech API, which sends the audio to Google. Playwright drives a
  separate Chromium.

### What Tiger would do differently (inferred; nothing built or measured)

- **Local decision model.** The job is "probability per option, given a state and a question". Any
  small open-weights language model can give that in one forward pass by reading the next-token
  probabilities over the option labels, with no generation loop. Whether a model small enough to
  answer in well under 300 ms on a founder's Mac is accurate enough, in Japanese and English, is
  **unknown** and is the first thing to measure.
- **Order the prompt for the cache.** Page elements first, transcript last: the elements change only
  when the page changes, the transcript grows by a word. With the prefix cached, each new word costs
  its own tokens instead of the whole 3,000 to 6,000.
- **The action set is the engine's typed command contract** (`packages/shared/src/ipc.ts`): tabs, tab
  groups, find, scroll, navigation, plus "hand this to the main agent". Actions run in the Electron
  main process; no Playwright or CDP hop.
- **Two paths.** The decision model answers "is this a command, and which"; anything that needs
  writing or several steps goes to the main agent. The decision model never types text of its own.
- **Local speech-to-text.** The Web Speech API route sends audio to Google and cannot be copied.
  A streaming recogniser that runs on the machine and handles Japanese is **unknown** and needs its
  own comparison.
- **Invariant 2 applies.** Blocklisted pages and private windows are never snapshotted for the
  decision model either.

### First steps, in order

1. A test set before any model: about 200 spoken commands in Japanese and English, each with a page
   snapshot and the correct action, taken from real use of Tiger. Without it "fast enough and right
   often enough" cannot be judged.
2. Compare open-weights candidates on that set on Apple Silicon: accuracy, and time per decision with
   a cached prefix. Check each candidate's current licence and size against its own documentation,
   not from memory.
3. Compare local streaming recognisers for Japanese and mixed Japanese and English: delay to the first
   partial transcript, and error rate on the command set.
4. Read the prior work for what to reuse: jev-voice-browser (MIT), the Jev integration in Stagehand
   (https://github.com/browserbase/stagehand), and jev-desktop, mobile-jev and ego-jev as listed at
   https://aiskill.market/blog/jev-browser-and-desktop-agents (their licences and claims were not
   checked at the source).
5. Only then design the Orb around the measured delay.

## 2. Open items from the build

Contract (`packages/shared`):
- `Space.seal`: the seal is the first character of the name today and cannot be edited.
- A role-change route for the members screen.
- Host counts per category for the protected-list popover (`classify.ts`).
- `favicon` and `visitedAt` on `Suggestion`; `favicon` on `HistoryEntry`.
- A `focus-previous-region` shortcut action.
- An idempotency key on `postMessage`.

Browser:
- Tab groups in the engine (the Stage Manager model) and the screen-context change (option B).
- Motion from `design/final/DESIGN.md` section 6.
- The invite dialog can be reopened repeatedly by a page that navigates to `tiger://invite/...`.
- The Space menu scrolls as a whole past seven Spaces instead of scrolling only its list.
- Offline: a question sent just before the connection drops gets no halt block.
- Japanese input: the candidate window is sometimes displaced to the top left (seen on the founder's
  Mac; conditions unknown).
- Notion sign-in was not detected after a restart in the spike (possibly the wrong cookie domain).

Never run:
- Any macOS or Windows build of the app; Google sign-in and Docs export against real Google; OpenAI and
  Gemini; Slack and Notion extraction on live pages; Microsoft 365; passkeys.
