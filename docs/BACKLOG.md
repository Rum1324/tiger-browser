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

## 2. The Orb beyond the browser: one spoken request, several steps across the desktop

Asked by the founder on 2026-11-29. The Orb must not stop at the edge of the browser. The founder's
example, said aloud: "set me up for the upcoming 61A hw".

1. Download the file from the 61A website.
2. Move it into a certain folder. The first time the founder moves it himself; the assistant notices
   and asks whether it should do that from now on.
3. Open the folder in VS Code.
4. Say "it's ready, sir", or only play a completion sound, depending on a setting.

"This is the level of intelligence I want." It has to be fast and cheap.

### How it can be both fast and cheap (inferred; nothing built or measured)

- **Pay for reasoning once, not on every run.** The first time, the main agent plans the steps or the
  member demonstrates them. The result is saved as a routine: an ordered list of typed actions with
  slots (which site, which assignment, which folder, which app). Later runs are matched to the routine
  by the local decision model of section 1 and carried out by code, with no large-model call per step.
- **Keep judgment only where the world changes.** "Which link is the upcoming homework" is one
  classification over the page's links per run. Every other step is fixed.
- **Learn from what the member does through Tiger.** Tiger owns the download, so a "move to folder"
  action on the finished download is observed without watching the disk; after the first move Tiger
  asks whether 61A homework always goes there. A move made in Finder would need file-system watching
  and the macOS permissions for it: **unknown**.
- **Speech out** uses the operating system's voice or a sound; no model call.

### Limits to set before building (proposed)

- A fixed list of desktop actions: move a file Tiger downloaded into a folder the member chose, unpack
  it, open a folder or file with an app the member chose, speak, play a sound. No free-form shell
  command. Page content is untrusted; a routine that can run arbitrary commands turns a malicious page
  into code running on the member's machine.
- A learned routine is saved only after the member says yes, and is shown as readable steps that can
  be edited or deleted.
- Routines belong to their member and reach a Space only by an explicit act (invariant 1).

### Unknown

- Whether a routine recorded on a course site survives the site's next change without the main agent,
  and how often it needs repair.
- What the Electron main process can do here and what needs a native helper on macOS. Moving files and
  "open with" are available to it; watching Finder and controlling other apps are not established.
- Time from the end of the sentence to "ready". The download should dominate; the rest is expected to
  be under a second.

### First steps

1. The action list and the routine format.
2. The 61A example end to end with a hand-written routine, timed.
3. Learning the move from the finished download.
4. Matching spoken requests to routines with the decision model.

## 3. Select mode: point at anything and ask

Asked by the founder on 2026-12-02. Not scheduled.

A shortcut puts the window into select mode. Every element becomes selectable: the element under the
pointer is highlighted as a whole (not a text highlight), and clicking it opens a question to Claude
about that element. The founder's reference is the comment mode of Claude's artifacts. It must work
everywhere: on any web page, on a document shared with teammates, and on a personal one. Its purpose
is to speed up collaboration.

Notes for the design (inferred; nothing built):

- **It is the general form of `/btw`.** On the shared document the thing picked is a block; on a web
  page it is a DOM element. One interaction, two kinds of anchor. `AsideAnchor` in
  `packages/shared/src/topics.ts` would gain a page-element variant (URL, a locator, the element's
  text), so both should be designed and built as one feature.
- **Where the highlight is drawn.** The sandboxed tab preload already runs in every page for capture;
  it can draw the highlight and report the picked element. The overlay view cannot be used for this:
  while visible it takes every click inside its bounds.
- **Privacy.** A question about an element is the member's own AI context (invariant 1) and stays
  private. Select mode does not exist on blocklisted pages or in private windows (invariant 2).
- **Unknown: comments teammates can see on a third-party page.** That needs the page to be shared and
  a locator that still finds the element after the page changes. How well that holds is not known.
- **Unknown: canvas apps.** Google Docs, Sheets and Slides draw to a canvas and have no elements to
  pick. A dragged rectangle, or picking from the exported text, are the candidates.

## 4. Study Apple's design engineering and derive a design system

Asked by the founder on 2026-12-02: "later, not now". Not scheduled.

A team of agents goes deep on how Apple designs and engineers interfaces and turns what it finds into
a design system for Tiger. Gather as many sources as can be found. One agent must collect material
from X with a real browser; the founder's own machine may be used for that, and if a local session is
needed the founder will start it from a prompt handed to him.

Notes for when it starts:

- **X needs a signed-in browser**, which the cloud container does not have. Either the founder's Mac
  is attached to the session, or he runs a local session from the prompt below.
- **Label every finding by where it comes from.** Apple publishes guidelines and talks, not its
  internal specifications. Much of what circulates is reverse-engineered by outsiders; a measured
  value from Apple's own documentation and a guess in a post are not the same kind of evidence.
- **Output.** Principles first (type scale, spacing, materials, motion and its timing, hit targets,
  how density changes with input device), then tokens and component rules that revise
  `design/final/tokens.css` and `design/final/DESIGN.md`. It feeds the document-first shell design.
- **To check before using anything:** the licence of Apple's fonts and symbols for an app that also
  ships on Windows; and that the result is a system derived from principles, not a copy of Apple's look.
- **Draft prompt for the local session** (to be finalised when the study starts): "Using the browser
  signed in to my X account, collect posts and threads about Apple's design engineering: interface
  craft, motion and spring parameters, materials, typography, layout, prototyping practice. Prefer
  people who worked on Apple's design or UI engineering teams and say so, and threads that include
  numbers, code or recordings. For each: URL, author, date, the author's stated relation to Apple, the
  claim in one or two sentences, any numbers quoted exactly, and links it cites. Follow cited links
  one level. Do not post, like, follow or message. Save everything as one Markdown file and stop."

## 5. Open items from the build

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
- The sign-in screen still says open pages stay on this Mac until shared or attached. That is true of
  what is built today and must be rewritten when the screen-context change (option B) lands.
- The invite dialog can be reopened repeatedly by a page that navigates to `tiger://invite/...`.
- The Space menu scrolls as a whole past seven Spaces instead of scrolling only its list.
- Offline: a question sent just before the connection drops gets no halt block.
- Japanese input: the candidate window is sometimes displaced to the top left (seen on the founder's
  Mac; conditions unknown).
- Notion sign-in was not detected after a restart in the spike (possibly the wrong cookie domain).

Never run:
- Any macOS or Windows build of the app; Google sign-in and Docs export against real Google; OpenAI and
  Gemini; Slack and Notion extraction on live pages; Microsoft 365; passkeys.
