# Day-1 spike result: Google refuses sign-in from the Electron shell

Run by the founder on 2026-11-28 on macOS 26.6.2 (arm64) with `spike/` at Electron 45.5.0 / Chromium
156.0.8078.109. Account identifiers and session tokens are removed from the URLs below.

## What was measured

| Check | Result |
| --- | --- |
| Google sign-in, UA mode `chrome-like` | **Blocked.** Google answered with `accounts.google.com/v3/signin/rejected?flowName=GlifWebSignIn&rrk=46`, the page "This browser or app may not be secure". |
| Google Docs: new document | Blocked by the same page (redirected to sign-in, then rejected). |
| Every other check | Not run. |

- User-Agent sent (header and `navigator.userAgent`): `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36`
- `Sec-CH-UA` brands: `"Not:A-Brand";v="8", "Chromium";v="156"` (no Google Chrome brand).
- The rejection arrived after the account identifier was entered and before any password step.
- No Google cookie existed at launch: this was a first sign-in on a clean profile.

## What it means

- Removing the `Electron/x` token from the User-Agent is not enough. Google identifies the shell by
  something else (the brand list, the shape of `window.chrome`, or other script-visible properties);
  which one is unknown.
- Not yet measured: the other two modes of the spike (`SPIKE_UA=firefox-google`, which sends a Firefox
  User-Agent to accounts.google.com only, as the Min browser does; and `SPIKE_UA=electron-default`).
- `docs/HANDOFF.md` section 6 states the consequence: "If blocked, that decides the engine question
  toward a Chromium fork early."

## Correction to the spike

The first version of the spike recorded full URLs, and Google's rejection URL carries the account's
email address in a query parameter. The README said no email address would be recorded; that was wrong.
The spike now keeps only the origin, the path and the parameters that describe the flow.


## Second run, same day: Electron's own User-Agent passes

Run by the founder at 20:00 to 20:07 UTC with the spike's new default (`electron-default`), on a clean
profile. Account identifiers, workspace names and local paths are left out.

- User-Agent sent: `… (KHTML, like Gecko) tiger-electron-spike/0.1.0 Chrome/156.0.8078.109 Electron/45.5.0 Safari/537.36`

| Check | Result |
| --- | --- |
| Google sign-in (password, then phone prompt as second factor) | Pass |
| Google Docs: new document, typing, paste, comment | Pass |
| Google Docs: Japanese IME | Pass, with a defect: the candidate window sometimes appears displaced toward the top-left; not reliably reproducible |
| Google Docs read as Markdown through the signed-in session (`export?format=md`) | Pass: HTTP 200, `text/x-markdown` |
| Google Drive | Pass |
| Slack sign-in and sending a message | Pass |
| Notion sign-in and editing a page | Pass |
| File download | Pass |
| Notification permission prompt | Pass (prompt shown) |
| Login persists after quitting and reopening | Pass (Google and Slack session cookies present at relaunch) |
| OAuth consent page in a tab | Pass |
| Microsoft 365, passkey prompt, file upload | Not run |

Observations:
- No macOS password dialog appeared at sign-in. Electron has no password manager, no autofill and no
  iCloud Keychain passkeys; the founder typed the password and approved on a phone.
- The spike's cookie check found no Notion cookie at relaunch although Google's and Slack's were there.
  Either the check looks at the wrong domain (Notion now serves from `app.notion.com`) or the Notion
  login did not persist. Unresolved.

Consequences:
- The engine question is no longer urgent. Tiger's engine now sends Electron's own User-Agent
  (`apps/browser/src/main/user-agent.ts`). Google's written policy still names embedded frameworks as
  blocked, so this can stop working without notice; the Chromium fork stays a planned project
  (`docs/research` and the fork-cost findings), not an emergency.
- The Google Docs capture path (export through the member's own session, no OAuth) works with real
  cookies.
