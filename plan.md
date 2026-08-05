# Delta Connect — Build Plan (Creatyvot clone)

A full-feature clone of **Creatyvot** (creatyvot.com) — a WhatsApp Business API CRM, AI chatbot & automation platform. This plan is reconciled against a **live walkthrough** of the logged-in `/user` dashboard, so no functions or features are lost.

- **Decisions:** separate repos (not a monorepo), **no Docker**. MongoDB via Atlas, Redis via Upstash (or local MongoDB/Memurai). `ngrok` exposes the webhook to Meta in dev.
- **Repos:** `whaty-backend` (Bun + Express + TypeScript + Mongoose + JWT) · `whaty-frontend` (Next.js 15 + Tailwind).
- **Stack change (2026-07-09):** backend switched from NestJS + Prisma + PostgreSQL to **Bun + Express + TypeScript + MongoDB (Mongoose)**. The existing NestJS scaffold must be re-built on the new stack (see Status, §4).

---

## 1. Confirmed feature map (from the live dashboard)

Top nav: **Dashboard · Inbox · Marketing▾ · Management▾ · Billing▾ · Settings▾ · user menu**

| Area | Route | Features |
|---|---|---|
| Dashboard | `/user` | Greeting, quick links, widgets: Message Activity (7D/30D chart), File storage, Unread, AI Agents, Recent Activity, Full Inbox |
| Team Inbox | `/user/inbox` | Search; filters (All Statuses, All Assignees); conversation list w/ avatars, mark-unread, "agent · Auto" assignee; chat thread + in-conversation search; Contact Info panel (status, category, auto-assign toggle, add/remove agent, set label, notes); deep-link `?chatId=` |
| Campaigns | `/user/campaigns` | Tabs: Create Template, Template Library, Send Campaigns, Campaign Dashboard; template wizard (Basic→Content→Review&Submit); category (Utility/Marketing/Auth), language, clone-from-approved, live preview, unsubscribed auto-skip |
| Automations | `/user/automations` | Create/Manage Chatbots; visual Flow builder; prebuilt templates (Wa Chatbot, Restaurant) |
| Catalog / E-commerce | `/user/e-commerce`, `/e-commerce/catalog` | Product catalog + WhatsApp commerce |
| Agents | `/user/agents` | Agent Management: total/active/online agents, chats handled, per-agent performance |
| Chat routing | `/user/chat-routing` | Pods, queues, assignment rules |
| Phonebook | `/user/phonebook` | Multiple phonebooks (segments) w/ counts; contacts table (Name, Mobile, Var1/Var2 custom vars, Date); export; bulk select |
| Clinic CRM | `/user/clinic-crm` | Vertical CRM: Appointments, Doctors, Binding, Submissions |
| Subscriptions | `/user/subscriptions` | Plan Ultimate = AED 3,000/mo; add-on agent seats AED 199/seat; tiers incl. Growth; billing period |
| File storage | `/user/storage` | Storage usage & details |
| API Access | `/user/api-access` | Public API key; Meta Cloud API v2 (v25.0); base URL + auth docs |
| Meta Setup | `/user/meta-setup` | WABA onboarding wizard; tech-provider compliance |
| WhatsApp Flows | Settings | Native WhatsApp Flows builder |
| Conversational Components | Settings | Ice-breakers / commands / greeting |
| Flow submissions | Settings | Captured flow-form data |
| Google Auth | `/user/google-auth` | Google OAuth configs (lead forms / Sheets) |
| Protection Mode | Settings | Anti-block / spam protection |

---

## 2. Architecture

**Frontend — `whaty-frontend`**: Next.js 15 (App Router) + TypeScript, Tailwind + shadcn/ui, TanStack Query, Socket.IO client for the inbox. Types generated from the backend's OpenAPI via `openapi-typescript`.

**Backend — `whaty-backend`**: **Bun** runtime + **Express 5** + TypeScript (no build step — Bun runs TS natively; `bun --watch` in dev). **Mongoose + MongoDB (Atlas)** with `orgId` compound indexes for tenancy. **Zod** for request validation, with the OpenAPI spec generated from Zod schemas (`@asteasolutions/zod-to-openapi`) so the frontend type-sync keeps working. **Socket.IO** for realtime inbox events. Redis + BullMQ (broadcast fan-out, retries, Meta rate-limit), S3/R2 media storage, JWT (access + rotating refresh, `jsonwebtoken` + `bcryptjs`) + org-scoped RBAC via Express middleware.

**Hard dependency:** WhatsApp Cloud API (Meta Graph API) — Business account, verified business, WABA, phone-number registration, public HTTPS webhook.

**Core data model (MongoDB collections):** `organizations, users, contacts, conversations, messages, templates, broadcasts, chatbot_flows, integrations, webhook_events` (+ later: phonebooks, agents, pods, subscriptions, catalog_products, clinic_* collections). Every tenant-scoped collection carries an indexed `orgId`; uniqueness rules (e.g. one contact per phone per org) enforced with compound unique indexes. No migrations needed — Mongoose schemas + an index-sync step on boot. The 24-hour customer-service window rule is central to message-sending logic.

---

## 3. Phased plan (feature by feature)

### Phase 0 — Foundations ✅ DONE (rebuilt on Bun + Express + MongoDB)
Repos + tooling (Bun, no Docker), Atlas/Upstash datastores, Mongoose models + indexes for the core collections (`syncIndexes()` on boot), Meta webhook skeleton, Zod→OpenAPI→types sync.

### Phase 1 — Auth, Tenancy & RBAC ✅ DONE (rebuilt on Bun + Express + MongoDB)
Signup/login (JWT access+refresh, rotating with unique `jti`, sha256-hashed at rest), multi-tenant orgs (orgId scoping), roles (ADMIN/MANAGER/AGENT) via Express middleware, app shell with full module nav. *Fixed a rotation bug inherited from the NestJS version: bcrypt truncates at 72 bytes, so comparing raw JWTs matched any of the user's tokens.*

### Phase 2 — WABA Connection & Messaging Core ✅ DONE (manual connect; needs real Meta creds to go live)
- ✅ Connect number (manual: phone-number ID + token, validated against Graph API before saving) — **Meta Setup page** (`/meta-setup`) with status card, webhook config display, disconnect, test-template send. *Embedded Signup deferred (needs approved Meta tech-provider app).*
- ✅ Send-message service (Graph API `/messages`: text/media/template) with QUEUED→SENT/FAILED persistence
- ✅ Inbound webhook processor (upsert contact + conversation, store message; media stored as Meta media id — download/S3 comes with the Phase 3 inbox)
- ✅ Status callbacks (sent→delivered→read→failed, no-downgrade ranking, wamid dedup, optional X-Hub-Signature-256)
- ✅ 24-hour window engine (blocks free-form outside window with 422 WINDOW_CLOSED; templates pass; `windowExpiresAt` exposed on conversations)
- Smoke-tested end-to-end against local MongoDB (auth, webhook inbound, window enforcement, status ranking). Live sending still needs a real WABA token — see §4.

### Phase 3 — Team Inbox (the product's heart) ✅ DONE
- ✅ Conversation list (filters: status, assignee; search by name/number) + **realtime** updates via Socket.IO (JWT-authed, per-org rooms)
- ✅ Chat thread (in/out bubbles, delivery/read ticks, template rendering) — media download + infinite scroll deferred
- ✅ Composer — text send with **window-aware** switch (outside 24h → template-only with one-click hello_world); emoji/attachments/voice deferred
- ✅ Assignment (assign to member / unassign, "me" shortcut); labels; **internal notes** (per-conversation, agent-only)
- ✅ **Contact Info side panel** (name, category, status, assignee, labels, notes)
- ✅ Deep-link `?chatId=`
- Backend: Socket.IO layer + inbox endpoints (PATCH conversation, mark-read, notes, PATCH contact, conversation-scoped send). Verified live end-to-end in the browser: list/thread render, inbound message appears in the open thread with no refresh and reorders the list, status/label/assignee/note changes persist. `bun run typecheck` passes; `next build` passes.
- Leftovers rolled forward: canned/quick replies, media handling, auto-assign rules (auto-assign rules belong with Phase 7 chat-routing).

### Phase 4 — Contacts / CRM (Phonebook) ✅ DONE
- ✅ Multiple **phonebooks / segments** with live counts (create/rename/delete; contact can belong to many)
- ✅ Contacts table with **custom Var fields** (Var1/Var2… as `attributes`), tags, lead stages; search, pagination, bulk select
- ✅ CSV **import** (dedup/upsert by phone, invalid rows skipped, extra columns → custom vars, optional phonebook assignment) and **export** (custom vars become columns)
- ✅ Opt-in/out incl. **STOP/UNSUBSCRIBE** handling in the webhook (inbound STOP → `optIn:false`, START → `optIn:true`); bulk opt-out/opt-in/add-to-phonebook/delete
- Backend: Phonebook model + `phonebookIds` on contacts; contacts+phonebooks CRUD, `/contacts/import`, `/contacts/export`, `/contacts/bulk`. Frontend: Phonebook page (segment sidebar with counts, contacts table, add/import/export, bulk bar). Verified: API smoke tests (counts, vars, search, CSV round-trip, STOP) + browser (list renders, segment filter, bulk bar). `bun run typecheck` + `next build` pass.

### Phase 5 — Templates & Campaigns ✅ DONE
- ✅ Template **wizard** (Basic→Content→Review) + Meta submission (`message_templates`) + status **sync** from Meta; placeholder auto-count
- ✅ **Template Library** with status badges (DRAFT/PENDING/APPROVED/REJECTED), submit/delete
- ✅ Campaign builder (Send Campaign) + **variable mapping** ({{n}} → name / `attr:Var` / literal) + **segment** picker + live recipient estimate
- ✅ **BullMQ queue + worker** (Redis) — rate-limited (≤20/s), 3 retries w/ exponential backoff, **unsubscribed auto-skip** (opt-out re-checked at send time), idempotent message per recipient; scheduling field present (cron trigger deferred)
- ✅ **Campaign Dashboard** — live stats (sent/delivered/read/failed/skipped) via Socket.IO `broadcast:progress`; delivery/read receipts roll up through `Message.broadcastId` in the webhook
- Backend: Template + Broadcast models, templates/campaigns modules, `queue.ts` (Redis/BullMQ). Verified end-to-end: created template, launched a campaign over a segment through the queue — opt-out skipped up front, worker processed with retries, completion detected, and a simulated delivered/read callback rolled into the dashboard. UI create→launch→live-dashboard loop confirmed in the browser. `bun run typecheck` + `next build` pass. *(Sends fail against the expired test token — the queue/stats path is fully exercised; live delivery just needs a valid token.)*

### Phase 6 — Chatbot, Flows & AI Agents ✅ DONE
- ✅ **Visual flow builder** (React Flow / `@xyflow/react`) — node palette (Message / Question / AI Reply / Handoff / End), drag-to-connect linear edges, question **option branches** rendered as labeled dashed edges, per-node inspector, bot-level Settings (trigger keywords / match-all / AI prompt+knowledge / away message)
- ✅ **Flow runtime** (`bot.service.ts`) — per-contact `FlowSession` state persisted across messages; nodes: keyword-branching questions (with re-ask on no match), free-text questions, auto-advancing message/AI nodes, human **handoff** (sets conversation PENDING), end. Hooked into the webhook processor (best-effort, never blocks ingestion; respects opt-out).
- ✅ **AI Agents** — Claude auto-replies via `@anthropic-ai/sdk` (`generateAIReply`, model `claude-opus-4-8`, conversation history + knowledge base). **Graceful fallback** when `ANTHROPIC_API_KEY` is empty so the feature runs and is testable without a key.
- ✅ **Working hours / away message** — outside-hours inbound gets the away message instead of starting the flow.
- ✅ **Prebuilt templates** — Welcome Menu, Lead Capture, AI FAQ Assistant (one-click instantiate).
- ✅ **In-app Test simulator** — pure `simulateFlow` engine + WhatsApp-style preview panel (scripted inputs → transcript) for testing a flow before enabling it.
- Backend: `Chatbot` + `FlowSession` models, `chatbots` module (CRUD + `/simulate` + `/from-template` + prebuilt catalog + toggle), `lib/claude.ts`, webhook hook. Frontend: `/automations` page + `FlowBuilder` component. Verified end-to-end: 6 engine cases (menu branches, unmatched re-ask, multi-question lead capture, AI fallback, no-trigger silence), a **real inbound webhook** driving a cross-message branching conversation (`hi`→menu, then `1`→pricing→end, `FlowSession` ACTIVE→COMPLETED with captured context), and the bot replies rendered live in the **Team Inbox**. `bun run typecheck` + `next build` typecheck pass.

### Phase 7 — Automation, Agents & Routing ✅ DONE (verified end-to-end 2026-07-11)
- ✅ **Trigger→action engine** (`automation-rules` module) — triggers: contact_created / conversation_created / inbound_keyword (any/all match); actions: add_tag, set_stage, add_to_phonebook, assign_agent (specific/auto), send_template, call webhook. Runs on the inbound webhook (best-effort), tracks runCount/lastRunAt.
- ✅ **Agent Management** (`agents` module) — list with live presence (Socket.IO) + workload (chats handled/open), summary (total/active/online), create/update/delete teammates, self-lockout guards, RBAC (ADMIN).
- ✅ **Chat routing** (`routing` module) — org routing config (round_robin / least_busy), agent pool, `autoAssign` fires on each new inbound conversation; assign_agent:auto reuses it.
- **Verified:** backend API tested end-to-end (register→agents CRUD→routing→rules→RBAC 403); a **simulated inbound webhook** fired the engine — contact tagged `hot-lead` + stage set + conversation auto-assigned + rule runCount incremented. Frontend: `/agents` (Agents & Routing) and `/automation-rules` render live data and the rule builder (trigger/action pickers) against local MongoDB; production `next build` passes with all routes. Redis not required for Phase 7 (broadcast-only).
- Deferred: n8n-specific integration, per-pod teams (single org pool for now), SLA timers.

### Phase 8 — Analytics, Billing & Settings ✅ DONE (verified 2026-07-11)
- ✅ **Analytics** (`analytics` module) — overview aggregations: totals, conversations-by-status, inbound/outbound messages-by-day series, delivery funnel, contact pipeline by stage, agent leaderboard, recent campaigns. Frontend `/analytics`.
- ✅ **Billing** (`billing` module + `lib/plans.ts`) — plan catalog (Free/Growth/Ultimate, AED pricing mirroring Creatyvot), agent-seat add-ons (AED 199/seat), usage metering (seats/contacts/messages vs plan limits), change-plan, set-seats. Frontend `/billing` with usage bars + plan cards.
- ✅ **Settings** (`settings` module) — business profile (name/about/website/industry/timezone) + notification prefs. Frontend `/settings`.
- Verified: pages load and render live data (Analytics, Billing & Subscription). Deferred: wallet top-up/invoices PDF, real payment gateway (plan change is immediate in demo).

### Phase 9 — Integrations & Developer API ✅ DONE (verified end-to-end 2026-07-11)
- ✅ **Public REST API + API keys** (`api-keys` + `public-api` modules) — generate/list/revoke keys (sha256-hashed, shown once), API-key auth middleware (`X-API-Key`/Bearer), public v1 endpoints: `GET /public/v1/me`, `GET/POST /public/v1/contacts`, `POST /public/v1/messages`. Frontend `/api-access` with key management + live docs.
- ✅ **Integrations** (`integrations` module) — catalog of Shopify / HubSpot / Zoho / Google Sheets / **Google Auth** / **Outbound Webhook**; connect/toggle/disconnect, secret redaction. Frontend `/integrations` with connector cards + per-type config forms.
- **Verified:** full API test — key create→list→revoke (revoked key → 401), public API `/me`+`/contacts` (GET/POST) with key auth, `/messages` reaches send logic (409 WABA_NOT_CONNECTED), auth failures (no/bad key → 401), integration connect (secret redacted) → toggle → disconnect. Frontend `/api-access` and `/integrations` render live seeded data. `bun run typecheck` + `next build` (all routes) pass.
- **Fixes made:** (1) public API was shadowed by the `'/'`-mounted routers' `requireAuth` → mounted `/public/v1` before them; (2) missing Redis crashed the API on boot → added queue/worker error handlers + `retryStrategy` + an `uncaughtException` guard so it boots cleanly (single warning) without Redis.
- Deferred: real OAuth flows for Shopify/HubSpot/Zoho/Google (stores credentials + connection state; live sync jobs are follow-ups), API rate-limiting/quotas.

### Phase 10 — E-commerce ✅ DONE (verified end-to-end 2026-07-11)
- ✅ **Product catalog** (`catalog` module + `product.model`) — CRUD products (SKU/retailerId, name, price, currency, category, image, availability), unique SKU per org.
- ✅ **Orders** (`order.model`) — manual order creation (contact + line items + auto total), status workflow (pending→confirmed→shipped→completed/cancelled), catalog stats (products/orders/revenue).
- ✅ **WhatsApp commerce** — inbound catalog `order` webhook messages auto-create an Order (`source: 'whatsapp'`) from `order.product_items`, plus an inbox summary line + `order:new` realtime event.
- Frontend `/catalog` (Catalog & Orders): stat tiles, Products grid (add/delete, stock badges), Orders table (status dropdown).
- **Verified:** API — product create/list/dup-SKU 409, order create (total computed), **simulated inbound WhatsApp order → Order with source=whatsapp**, stats. Frontend renders seeded products + order. `bun run typecheck` + `next build` (/catalog) pass.
- Deferred: syncing the catalog to Meta's Commerce Manager (interactive product messages need a Meta-linked catalog id), cart messages.

### Phase 11 — Advanced Meta & Verticals ✅ DONE (verified end-to-end 2026-07-11)
- ✅ **WhatsApp Flows** (`flows` module, `whatsapp-flow` + `flow-submission` models) — CRUD flows (name, flowJson, status DRAFT/PUBLISHED/DEPRECATED), submit endpoint, submissions store with per-flow counts. Frontend `/whatsapp-flows` (flows + submissions tabs).
- ✅ **Conversational Components** — ice-breakers, slash commands, greeting (on Organization; `GET/PUT /settings/conversational`). Frontend section in `/settings`.
- ✅ **Protection Mode** — anti-block throttling config (enabled, min delay, max/contact/day, warm-up) via `GET/PUT /settings/protection`. Frontend section in `/settings`.
- ✅ **Clinic CRM** vertical (`clinic` module, `doctor` + `appointment` models) — doctors CRUD, appointments CRUD + status workflow, overview stats. Frontend `/clinic` (appointments + doctors tabs, stat tiles).
- **Verified:** part of the full 0→11 regression (52/52 pass). Frontend `/whatsapp-flows`, `/clinic`, `/settings` compile + render live seeded data.
- Deferred: publishing Flows to Meta (needs Graph flow-publish API), Meta conversational-components API sync, bindings sub-entity.

### Phase 12 — Marketing site & launch ✅ DONE (verified 2026-07-11)
- ✅ **Public marketing site** — landing, `/features`, `/pricing` (mirrors plan tiers), `/about`, `/contact` (form), `/privacy` (GDPR/opt-in summary), shared `MarketingShell` nav + footer.
- ✅ **Programmatic SEO** — `/regions/[region]` (uae, saudi-arabia, india, uk, usa) and `/comparisons/[slug]` (wati, interakt, aisensy, hubspot) as SSG with `generateStaticParams` + per-page `generateMetadata`.
- ✅ **Launch hardening** — `robots.txt` + `sitemap.xml` (Next metadata routes), security headers in `next.config.mjs` (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy; X-Powered-By removed), Redis-optional boot, CORS reflecting localhost/127.0.0.1.
- **Verified:** production `next build` compiles ALL routes (6 marketing + 2 SSG SEO + 15 app + auth + robots/sitemap); all marketing pages return 200; security headers present; landing renders. Note (Next 15): route `params` are async (`Promise`) — dynamic pages await them.
- Operational follow-ups (not code): real payment gateway, load test at target throughput, DB backups + monitoring, pen-test.

**Sequencing rule:** 0→2 first (spine) · Inbox (3) before all user-facing modules · Templates before Campaigns & Bot · CRM before Automation/Integrations · verticals (10–11) last.

---

## 4. Status — what's done / what's next

**Done**
- Live-site analysis (all ~20 modules + routes mapped above).
- `whaty-frontend` scaffolded — landing + login/signup + dashboard shell + **Meta Setup page** (`/meta-setup`). `next build` passes.
- `whaty-backend` rebuilt on **Bun + Express + TS + Mongoose** (Phases 0–1) and **Phase 2 complete**: WABA connect, send service (text/template/media), inbound webhook + status callbacks, 24-hour window engine. `bun run typecheck` + `bun test` pass; smoke-tested end-to-end against a local MongoDB (auth + rotation, webhook inbound → contact/conversation/message, window enforcement, status ranking, Meta-retry dedup).

**Self-service onboarding (Embedded Signup) — built, code-ready:** `/waba/embedded-signup` + `/waba/embedded-config` endpoints (OAuth code→token exchange, auto app→WABA webhook subscription, shared `storeWaba`); Meta Setup page shows a one-click **"Connect WhatsApp Business Account"** Facebook button that lets any business self-onboard their own number — no token copying. Gated on `META_APP_ID`/`META_CONFIG_ID`/`META_APP_SECRET`; until set it degrades gracefully to the manual token form. Activates once the Meta app clears **App Review** (Advanced Access for `whatsapp_business_management` + `whatsapp_business_messaging`) + Tech Provider/Embedded Signup config. Multi-tenancy (org-per-signup, isolated data) was already in place.

**Next**
1. (You) For production: MongoDB Atlas cluster, Redis (Upstash) for the broadcast queue, a **permanent** Meta system-user token (test-console tokens expire in 24h and rotate), an approved WABA + approved templates, and a stable public webhook URL (ngrok free URL changes each restart → re-point in Meta ▸ WhatsApp ▸ Configuration and re-subscribe the `messages` field). Live 2-way messaging + a live campaign both proven on the test number (campaign sends fail only because the console token expired).
2. (Build) Phase 7 — Automation, Agents & Routing: trigger→action engine + webhooks/n8n; human agent management (online status, performance); chat routing / pods (queues + auto-assignment rules). *(Phase 6 handoff already flips conversations to PENDING, ready for routing.)*
3. (Optional Phase 6 follow-ups) Set a real `ANTHROPIC_API_KEY` to activate live Claude replies (fallback works without it); add a WhatsApp interactive-buttons/list message type for question nodes (currently numbered text replies); analytics on bot deflection / handoff rate.
4. (Later) Phase 3 leftovers: canned replies, inbound media download → S3/R2, emoji/attachments/voice, infinite scroll. Phase 4: per-contact edit modal, import dedup preview. Phase 5: campaign scheduling cron, template header/button components beyond text.

**Verified live (2026-07-10):** connected the real `whtssap_api` test WABA, sent template messages **received on a real phone**, confirmed inbound + realtime into the Team Inbox after subscribing the `messages` field, and ran campaigns through the **BullMQ queue** with live dashboard stats. Local infra now includes **Redis** (Homebrew). Phases 0–6 done (auth/tenancy, WABA + messaging core, Team Inbox, Contacts/CRM, Templates & Campaigns, Chatbot/Flows/AI Agents).

**Open decision:** (A) build core SaaS first (Phases 2–8), verticals later — *recommended*; or (B) match the live product 1:1 including Clinic CRM / e-commerce / WhatsApp Flows from the start.
