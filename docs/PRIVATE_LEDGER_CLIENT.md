# Authenticated Creators feed client

The public repository contains only UI, a disabled service URL config and synthetic
fixtures. No real creator records, financial snapshots, keys or tokens are stored.
The existing encrypted Studio packet is unchanged. The client mounts only after
Studio unlock, but financial access is separately enforced by the private server.

Backend: social-pipeline PR #161, docs/PRIVATE_CREATOR_SYNC.md. An approved GitHub
account logs in through that service. The browser receives only an HttpOnly session
cookie for the service; no API token or decryption key appears in source/storage.

`studio/private-ledger-config.json` intentionally has service_origin=null. The UI
states BLOCKED until the approved private HTTPS service and owner allowlist exist.
Do not enable it against an unreviewed host or expose the private ledger as static
JSON/CSV. Owner approval is required for host, GitHub App and live-data acceptance.

The table includes code, deal, activation, redemptions, buyers, spending, earnings,
hold, available balance and next payout. Missing current-export fields stay UNKNOWN.
It shows synchronization freshness separately from game-data freshness, correction
history, and a paginated owner payout-review list. No payment action exists.

Tests: 12 existing parser checks, five existing browser scenarios and six new browser
scenarios. New checks intercept every request with synthetic responses: locked and
unconfigured pages make no data request, unauthenticated responses reveal no rows,
values render as inert text, logout/relock clear private results, and no browser
storage is used. The backend independently tests signed events, OAuth, authorization,
retries and corrections. No live financial service or actual password unlock is claimed.

Deployment of this UI does not enable synchronization. The private encrypted-page
publisher must retain both extension script tags when regenerating studio/index.html.
Rollback removes the added private client tag/config/script, keeping the prior local
viewer and the latest encrypted payload. Never replace a newer packet with an old one.
