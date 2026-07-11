# whaty-backend

WhatsApp Business CRM API — **Bun + Express 5 + TypeScript + Mongoose (MongoDB) + JWT**. Phases 0–2.

## What's wired
- **Auth**: register (creates org + admin), login, refresh (rotating, sha256-hashed), logout — JWT access + refresh with unique `jti`.
- **Multi-tenancy**: every collection is scoped by `orgId`; queries filter by the caller's org.
- **RBAC**: `ADMIN` / `MANAGER` / `AGENT` via `requireAuth` / `requireRole` Express middleware.
- **Core models**: organizations, users, contacts, conversations, messages, waba_accounts, webhook_events (Mongoose schemas + deterministic `syncIndexes()` on boot — no migrations).
- **WABA connect (Meta Setup)**: `POST /api/waba/connect` validates the phone-number ID + token against the Graph API before saving; status/disconnect/webhook-config endpoints.
- **Send service**: `POST /api/messages/send` — text / template / media via Graph API `/messages`, with per-message QUEUED→SENT/FAILED persistence.
- **24-hour window engine**: free-form sends outside 24h of the last inbound message are rejected (`422 WINDOW_CLOSED`); templates always pass.
- **WhatsApp webhook**: GET verification handshake + POST processor (inbound messages → contact/conversation/message, status callbacks with no-downgrade ranking, wamid dedup on Meta retries, optional `X-Hub-Signature-256` check via `META_APP_SECRET`). Raw events stored in `webhook_events`.
- **Health**: `GET /api/health`.
- **OpenAPI**: `bun run generate:openapi` emits `openapi.json` (from the zod schemas) for the frontend's `npm run generate:types`.

## Setup (no Docker)
```bash
bun install
cp .env.example .env          # then fill MONGODB_URI (Atlas) etc.
bun run dev                   # http://localhost:4000/api
```

### Datastores
- **MongoDB**: Atlas free tier (put the connection string in `MONGODB_URI`) or local `mongod`.
- **Redis**: Upstash free tier (used from Phase 5 for campaign queues; not required yet).

### Expose the webhook to Meta (dev)
```bash
ngrok http 4000
# Meta webhook callback URL: https://<ngrok-id>.ngrok.io/api/webhooks/whatsapp
# Verify token: value of WHATSAPP_VERIFY_TOKEN
```

## Key endpoints
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create org + admin |
| POST | `/api/auth/login` | – | Get token pair |
| POST | `/api/auth/refresh` | – | Rotate tokens |
| POST | `/api/auth/logout` | Bearer | Revoke refresh |
| GET | `/api/users/me` | Bearer | Current user + org |
| GET | `/api/users/team` | Bearer (admin/manager) | Org teammates |
| GET | `/api/waba/status` | Bearer | WhatsApp connection status |
| POST | `/api/waba/connect` | Bearer (admin/manager) | Connect number (verified against Meta) |
| DELETE | `/api/waba/disconnect` | Bearer (admin) | Disconnect number |
| GET | `/api/waba/webhook-config` | Bearer | Callback path + verify token for Meta |
| POST | `/api/messages/send` | Bearer | Send text/template/media (24h window enforced) |
| GET | `/api/conversations` | Bearer | Conversation list + window state |
| GET | `/api/conversations/:id/messages` | Bearer | Message thread |
| GET/POST | `/api/webhooks/whatsapp` | – (signature) | Meta verify + inbound events |
| GET | `/api/health` | – | Liveness |

## Tests
```bash
bun test          # unit tests (24h window engine)
bun run typecheck # tsc --noEmit
```
