# Deploying Delta Connect

- **Frontend** → `https://connect.deltadigitalacademy.com` (Vercel)
- **Backend**  → `https://connect-api.deltadigitalacademy.com` (VPS + nginx)

> Migrating from the old `whaty-delta.deltatradinghub.com` / `whaty.deltatradinghub.com` domains?
> Add the new domains in Vercel / DNS first, wait for them to resolve and get a valid TLS cert,
> confirm the app works end-to-end on the new domains, **then** switch Meta's App Settings and
> re-record the App Review videos (they show the domain on-screen). Don't delete the old domains
> until the new ones are verified working — keep them as a fallback during the cutover.

## Backend (VPS with nginx)

### 1. Get the code and dependencies on the server
```bash
sudo mkdir -p /var/www/whaty && sudo chown -R $USER /var/www/whaty
git clone <your-repo-url> /var/www/whaty
cd /var/www/whaty/whaty-backend
curl -fsSL https://bun.sh/install | bash     # if bun isn't installed
bun install --frozen-lockfile
```

### 2. Create the env file
`/var/www/whaty/whaty-backend/.env` (then `chmod 600 .env`):
```ini
PORT=4000
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/whaty?retryWrites=true&w=majority
REDIS_URL=redis://127.0.0.1:6379

# Public URLs
PUBLIC_APP_URL=https://connect.deltadigitalacademy.com
FRONTEND_URL=https://connect.deltadigitalacademy.com

# Secrets — generate with: openssl rand -hex 32
JWT_ACCESS_SECRET=<random>
JWT_REFRESH_SECRET=<random>
ENCRYPTION_KEY=<64 hex chars>

# Meta / WhatsApp
META_APP_ID=<app id>
META_APP_SECRET=<app secret>
META_CONFIG_ID=<embedded signup config id>
WHATSAPP_VERIFY_TOKEN=<any secret string you choose>
WHATSAPP_API_VERSION=v21.0

# Optional
ANTHROPIC_API_KEY=
```
Install Redis if it isn't there (needed for campaigns): `sudo apt install redis-server`.

### 3. Run it as a service
```bash
sudo cp deploy/whaty-api.service /etc/systemd/system/whaty-api.service
sudo systemctl daemon-reload && sudo systemctl enable --now whaty-api
curl localhost:4000/api/health          # must print {"status":"ok",...}
```

### 4. Point nginx at it  ← this is the missing piece today
```bash
sudo cp deploy/nginx-whaty-api.conf /etc/nginx/sites-available/whaty-api
sudo ln -sf /etc/nginx/sites-available/whaty-api /etc/nginx/sites-enabled/whaty-api
sudo rm -f /etc/nginx/sites-enabled/default        # removes "Welcome to nginx"
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d connect-api.deltadigitalacademy.com  # TLS (skip if Cloudflare terminates TLS)
```

Verify from anywhere:
```bash
curl https://connect-api.deltadigitalacademy.com/api/health
```

## Frontend (Vercel) — connect it to the backend
Project → Settings → Environment Variables:
```
BACKEND_ORIGIN       = https://connect-api.deltadigitalacademy.com
NEXT_PUBLIC_API_URL  = /api
NEXT_PUBLIC_SITE_URL = https://connect.deltadigitalacademy.com
```
Add `connect.deltadigitalacademy.com` as a domain on the Vercel project (Settings → Domains),
then point a CNAME/ALIAS for `connect` at Vercel per their instructions. Redeploy, then confirm
the proxy works:
```bash
curl https://connect.deltadigitalacademy.com/api/health   # -> {"status":"ok",...}
```

## Meta URLs (once the check above passes)
| Meta field | Value |
|---|---|
| Privacy Policy | `https://connect.deltadigitalacademy.com/privacy` |
| Terms of Service | `https://connect.deltadigitalacademy.com/terms` |
| Data Deletion Request URL | `https://connect-api.deltadigitalacademy.com/api/fb/data-deletion` |
| Deauthorize callback | `https://connect-api.deltadigitalacademy.com/api/fb/deauthorize` |
| Webhook callback | `https://connect-api.deltadigitalacademy.com/api/webhooks/whatsapp` (verify token = `WHATSAPP_VERIFY_TOKEN`, subscribe **messages**) |

> Callbacks can also point at the backend domain directly. Either works — just be consistent,
> and make sure `PUBLIC_APP_URL` matches the frontend.

## CI/CD (GitHub Actions)
`.github/workflows/ci-cd.yml` runs tests on every push/PR, and on `main` deploys automatically:
- **Frontend** — nothing to do here; Vercel's own GitHub integration deploys on push. Just confirm
  in the Vercel project (Settings → Git) that it's linked to this repo with **Production Branch = main**.
- **Backend** — the workflow SSHes into the VPS, `git pull`s, reinstalls, and restarts the
  `whaty-api` systemd service. Add these as **repo secrets** (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `SSH_HOST` | VPS IP or hostname |
| `SSH_USER` | the login user (e.g. `root`) |
| `SSH_PASSWORD` | that user's SSH login password |

> Using password auth for now. It's simpler to set up, but it means your VPS login password lives
> in GitHub's encrypted secrets store. Switch to a dedicated SSH key later (generate one, add the
> public half to `~/.ssh/authorized_keys`, swap the `password:` line in `ci-cd.yml` for `key:`) if
> you'd rather not have your real password stored there — the key is revocable independently of
> your account password.

The deploy user needs passwordless `sudo` for the restart command, or just use `root`. Add this
with `sudo visudo`:
```
deploy ALL=(ALL) NOPASSWD: /usr/bin/systemctl restart whaty-api
```
Also make sure `/var/www/whaty` is a git checkout owned by that user (see step 1 above) and that
`git pull --ff-only` will succeed non-interactively (no merge conflicts, no untracked `.env` changes
tracked by git — `.env` should already be gitignored).

Until these secrets are set, the deploy job fails fast with a clear error rather than deploying
silently to the wrong place — that's expected, not a bug, on a fresh clone.
