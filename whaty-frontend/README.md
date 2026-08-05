# whaty-frontend

Delta Connect marketing site + `/user` app — **Next.js 15 (App Router) + Tailwind + TypeScript**. Phase 0 + auth.

## What's wired
- **Marketing landing** (`/`) with feature grid.
- **Auth UI**: `/login` and `/signup` (creates org + admin), backed by JWT with automatic refresh.
- **App shell** (`/dashboard`): sidebar with every planned module (Inbox, Contacts, Broadcasts, Templates, Chatbot, Automation, Analytics, Integrations, Settings — marked "soon"), top bar, log out.
- **Auth guard**: unauthenticated users are redirected to `/login`.
- **RBAC demo**: dashboard loads the team list (admin/manager only) to prove role enforcement.
- **Typed API**: `npm run generate:types` turns the backend's `openapi.json` into `lib/api-types.ts`.

## Setup
```bash
npm install
cp .env.local.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:4000/api
npm run dev                          # http://localhost:3000
```
Run **whaty-backend** first (port 4000). Then sign up at `/signup`.

## Generate API types from the backend
```bash
# in whaty-backend:  npm run generate:openapi   (writes ../whaty-backend/openapi.json)
# in whaty-frontend:
npm run generate:types
```

## Structure
```
app/
  page.tsx              marketing landing
  (auth)/login|signup   auth screens
  (app)/                authenticated shell
    dashboard/          KPIs + team list
components/Sidebar.tsx  module navigation
lib/api.ts              fetch wrapper + token refresh
lib/auth.tsx            AuthProvider / useAuth
```
