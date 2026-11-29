# Private Creators viewer

Open /studio, unlock using the existing process, then Creators · payouts. Choose
one or more YYYY-MM.csv files from a private checkout/download of the game repo's
creator-ledger folder. No token, private ledger or creator record is stored in this
public repository. Browser File API reads only files the operator selects; no
upload, localStorage, sessionStorage, external API or payout operation is used.
Clear ledger or relock to remove the displayed records. The existing encrypted
payload is byte-for-byte unchanged.

The viewer is deployed UI, **not a configured automatic private GitHub feed**.
Do not expose a private ledger at a public URL to make it automatic. A future
protected feed or encrypted build step needs separately configured access. Current
monthly files are cumulative, can overlap house/creator attribution, and do not
provide redemption counts, precise held balance, export timestamp, reversals or a
next payment date. We do not fabricate those fields or add snapshots across months.
Ready means >=1,000 payable Robux pending Allan's reconciliation, not payment approval.

Checks: `node --test tests/creator-ledger.test.cjs` (12 tests), then
`node tests/creator-ledger.browser.cjs` using existing Playwright and Chromium.
Browser checks use synthetic files and a simulated decrypted DOM; real password
unlock is not claimed. Public homepage and /studio HTTP loads are checked after
GitHub Pages deployment. No server or Discord configuration changes.

The encrypted studio publisher must preserve the external
`/studio/creator-ledger.js` script tag when regenerating studio/index.html.
A later generator that replaces the whole page can remove this entry point;
check it after publishing an updated encrypted creator log. This repository does
not contain that private publisher. The extension never edits Creator Log,
Outreach, business email views or the encrypted payload.

Rollback: revert this website change only. It does not modify any ledger or
private repository. Do not replace a newer encrypted page with an older copy;
remove the single extension script tag from the current page instead if needed.
