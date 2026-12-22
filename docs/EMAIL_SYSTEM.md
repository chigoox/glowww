# Email System

Comprehensive multi-tenant email layer supporting templated + custom sends, suppression management, warm‑up caps, analytics, inbound capture, idempotency, retry/backoff, and exports.

## Overview
Components:
- Registry (`lib/email/registry.js`) – metadata & subject builders.
- Sender (`lib/email/send.js`) – orchestrates branding → render → provider → logging.
- Provider wrapper (`lib/email/provider/postmark.js`) – Postmark client with transient retry (3 attempts, jitter).
- Suppression (`/api/email/suppressions`) – CRUD for unsubscribe / manual blocks.
- Warm-up (`/api/email/warmup/stats`) – domain daily cap visibility.
- Messages (`/api/email/messages`, `/api/email/messages/[id]`) – list & detail (re-rendered HTML).
- Preview (`/api/email/templates/preview`) – render template without sending.
- Custom send (`/api/email/custom-send`) – arbitrary HTML with optional marketing unsubscribe headers.
- Inbound (`/api/email/inbound`) – webhook storage + list.
- Analytics (`/api/email/analytics/summary`) – per-site: totals, day series, template breakdown.
- Export (`/api/email/messages/export`) – CSV of recent messages.
- Idempotency (header `Idempotency-Key` on `/send`) – prevents duplicate sends.

## Who can do what
- Every route needs a signed-in person, and works only on the sites and records of that account. Each message, draft and test stores the `userId` it belongs to. A site id is public, so it never decides ownership. Records saved before `userId` existed are not shown.
- Businesses can send only the `site-user` templates. Account emails such as password resets need the internal key.
- Only `/unsubscribe` (signed link), `/events` and `/inbound` (shared secrets) work without a login. The inbound list is for admins.
- Emails always come from `no-reply@<host of PLATFORM_BASE_URL>`. Replies go to the site's `supportEmail`, or else to the account's email address.

## Settings
| Variable | Needed for |
|----------|------------|
| `PLATFORM_BASE_URL` | the sender address and unsubscribe links |
| `EMAIL_UNSUB_HMAC_SECRET` | marketing emails; without it production refuses to send them |
| `POSTMARK_WEBHOOK_SECRET` | delivery reports, sent as `X-Postmark-Webhook-Secret`; without it `/events` answers 503 |
| `INBOUND_WEBHOOK_SECRET` or `INBOUND_SECRET` | incoming email; without either `/inbound` answers 503 |
| `EMAIL_INTERNAL_API_KEY` | our own servers sending account emails |

Firestore Collections:
- `emailMessages` – outbound log (status, counts, attempts, provider ids).
- `emailSuppression` – `{ email, scope, reason }`.
- `emailDailyStats` – warm-up counters (domain, date).
- `emailInbound` – captured inbound emails.
- `idempotency` – key → result, for dedupe (shared with checkout).
- `emailQuotaUsage` – emails sent per account per UTC day.

Statuses: `queued` → `sent` → (`delivered` / `opened` / `clicked`) or `bounced` / `complained`.

Event Processing: `/api/email/events` updates opensCount, clicksCount, status transitions.

## Endpoints Summary
| Endpoint | Method | Purpose | Notes |
|----------|--------|---------|-------|
| `/api/email/send` | POST | Send registered template | Body: `{ to, templateKey, data, siteId, overrideSubject? }` |
| `/api/email/custom-send` | POST | Send custom HTML | Body: `{ to, subject, html, text?, siteId, marketing? }` |
| `/api/email/templates` | GET | List templates | key, audience, category |
| `/api/email/templates/preview` | POST | Render template preview | No send; validates requiredData |
| `/api/email/messages` | GET | List messages | Filters: `siteId,status,template,to,cursor,limit` |
| `/api/email/messages/[id]` | GET | Message detail + rendered HTML | Re-renders template safely |
| `/api/email/messages/export` | GET | CSV export | Query: `siteId,limit` |
| `/api/email/suppressions` | GET/POST/DELETE | Manage suppressions | By `siteId`; `platform-mkt` for admins |
| `/api/email/warmup/stats` | GET | Domain usage vs cap | Does not increment |
| `/api/email/analytics/summary` | GET | Email analytics (30d) | Query: `siteId,days?` |
| `/api/email/inbound` | POST/GET | Inbound webhook + list | POST needs a secret; GET is for admins |

## Idempotency
Include header `Idempotency-Key: <uuid>` on `/send`. A repeated key returns the first answer instead of sending again. Keys are kept apart per account.

## Retry & Backoff
Transient Postmark error codes (sample set: 406, 407, 600, 601, 602) retried up to 3 attempts with incremental jitter (≈200ms * attempt + random 0‑150ms). Attempts count stored in message document.

## Suppression Scopes
- Site marketing/unsubscribes: `site:{userId}/{siteId}` (older entries: `site:{siteId}`, still honoured when sending)
- Platform marketing: `platform-mkt`
(Transactional templates skip suppression unless `canUnsubscribe` or category `marketing`.)

## Warm-up
`checkWarmupCap` enforces per-domain daily send limit; stats endpoint gives read-only count/cap so UI can show badge.

## Inbound
Generic webhook captures minimal fields. Set `INBOUND_WEBHOOK_SECRET` for requests signed in `x-inbound-signature`, or `INBOUND_SECRET` for a plain `x-inbound-secret` header. Optional `STORE_INBOUND_RAW=1` to persist full payload (ensure PII policies).

## Security & Headers
- Internal key: set `EMAIL_INTERNAL_API_KEY` and send it as `x-email-internal-key` to use `/send` from our own servers.
- Unsubscribe tokens: signed, valid 30 days, made by `createUnsubToken`. Opening the link asks first; the button (and one-click unsubscribe in Gmail) posts.
- Idempotency header: `Idempotency-Key` as above.
- Inbound secret: `x-inbound-secret`.

## Analytics Fields
Per message: `opensCount`, `clicksCount`, `status` transitions tracked by events route. Aggregation groups by day (ISO date) and templateKey.

## CSV Export Format
Columns: `id,to,subject,templateKey,status,sentAt,opens,clicks` (UTF-8, quoted subject only). Limit capped at 5000.

## UI Integration
- Manager Drawer (`SiteEmailManager.jsx`): Messages, Drafts, Suppressions, Inbound tabs; compose modal (template/custom); warm-up badge; suppression warning; message detail drawer; preview button; CSV export.
- Dashboard analytics modal: appended Email Analytics section with chart & template list.

## Example Requests
Template Send:
```bash
curl -X POST https://your.app/api/email/send \
  -H 'Content-Type: application/json' \
  -H "x-email-internal-key: $EMAIL_INTERNAL_API_KEY" \
  -H 'Idempotency-Key: 123e4567-e89b-12d3-a456-426614174000' \
  -d '{"to":"user@example.com","templateKey":"account.verification","data":{"verificationUrl":"https://..."}}'
```
Preview:
```bash
curl -X POST https://your.app/api/email/templates/preview \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $ID_TOKEN" \
  -d '{"templateKey":"site.user.verification","data":{"verificationUrl":"https://..."},"siteId":"SITE123"}'
```
Export:
```bash
curl -H "Authorization: Bearer $ID_TOKEN" 'https://your.app/api/email/messages/export?siteId=SITE123&limit=500' -o emails.csv
```

## Future Enhancements (Suggested)
- Per-tenant dedicated server tokens / streams.
- Detailed engagement funnel (unique opens vs total).
- Template versioning & test data sets.
- Bulk send batching / queueing.

---
Maintained as part of glowww email subsystem.
