# Meta App Review — Delta Connect (WhatsApp Tech Provider / Embedded Signup)

This is the step-by-step to get your Meta app approved so **other businesses can connect their own
WhatsApp number** through Delta Connect (the SaaS / Tech Provider path). Steps marked **[you]** happen in your
Meta account; **[done]** are already handled in code.

---

## 0. What review actually grants
You are requesting **Advanced Access** to two permissions:
- `whatsapp_business_management`
- `whatsapp_business_messaging`

…plus **Tech Provider** status and an **Embedded Signup configuration** so your customers can onboard their
own WhatsApp Business Account (WABA) from inside Delta Connect.

---

## 1. Prerequisites already built (code) **[done]**
| Requirement | Where |
|---|---|
| WhatsApp webhook (verify + inbound + status) | `POST/GET /api/webhooks/whatsapp` |
| Embedded Signup endpoints (OAuth code → token, auto-subscribe) | `/api/waba/embedded-signup`, `/api/waba/embedded-config` |
| **Data Deletion Request callback** (signed-request verified) | `POST /api/fb/data-deletion` |
| **Deauthorize callback** | `POST /api/fb/deauthorize` |
| Deletion **status page** | `/data-deletion?code=…` |
| **Privacy Policy** page | `/privacy` |
| **Terms of Service** page | `/terms` |
| **Data Deletion instructions** page | `/data-deletion` |

All are tested. The only thing they need to go live is a **public HTTPS URL** (see step 2).

---

## 2. Make the app publicly reachable over HTTPS **[you]**
Meta calls your callbacks and opens your policy pages from the public internet — `localhost` will not pass.
Choose one:
- **Quick (dev/review):** run `ngrok http 3000` (frontend) and `ngrok http 4000` (backend), or better, deploy.
- **Production:** deploy frontend + backend to a host with a real domain (e.g. `app.yourdomain.com`).

Then set these env vars on the **backend**:
```
PUBLIC_APP_URL=https://<your-frontend-domain>
META_APP_ID=<your app id>
META_APP_SECRET=<your app secret>
META_CONFIG_ID=<embedded-signup configuration id>   # from step 5
WHATSAPP_VERIFY_TOKEN=<any secret string>
```
and on the **frontend**: `NEXT_PUBLIC_API_URL=https://<your-backend-domain>/api` (or `/api` if you proxy).

Note your public URLs — you'll paste them into Meta:
- Privacy Policy: `https://<frontend>/privacy`
- Terms of Service: `https://<frontend>/terms`
- Data Deletion: `https://<frontend>/data-deletion`
- Data Deletion **callback**: `https://<backend>/api/fb/data-deletion`
- Deauthorize **callback**: `https://<backend>/api/fb/deauthorize`
- Webhook callback: `https://<backend>/api/webhooks/whatsapp`

---

## 3. Business Verification **[you]** — do this first, it takes longest
1. Go to **business.facebook.com → Business Settings → Security Center**.
2. Start **Business Verification**. Provide: legal business name, address, phone, website (`https://<frontend>`),
   and a verification document (trade licence / incorporation). For **Delta Digital School**, use the registered
   entity documents.
3. Verification can take a few days. You cannot get Advanced Access without it.

---

## 4. App basics **[you]** at developers.facebook.com → your app → **App Settings → Basic**
- App name, **App icon** (1024×1024), **Category** = Business.
- **Privacy Policy URL** → `https://<frontend>/privacy`
- **Terms of Service URL** → `https://<frontend>/terms`
- **User Data Deletion** → choose **Data Deletion Request URL** → `https://<backend>/api/fb/data-deletion`
- **App Domains** → `<frontend-domain>` and `<backend-domain>`.
- Under **Facebook Login → Settings**: add the **Deauthorize callback URL** `https://<backend>/api/fb/deauthorize`
  and valid OAuth redirect URIs for your frontend.

---

## 5. Configure WhatsApp Embedded Signup **[you]**
1. App → **WhatsApp → Configuration** (or **Embedded Signup**): create a **Configuration**; copy its
   **Configuration ID** → set as `META_CONFIG_ID`.
2. Add your webhook: callback `https://<backend>/api/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`,
   subscribe the **messages** field.
3. In **App Roles → Roles**, add a Meta reviewer test user if asked; make sure you (admin) and a test account
   can run the flow.

---

## 6. Become a Tech Provider **[you]**
App → **WhatsApp → Getting Started / Tech Provider**: complete the Tech Provider onboarding (accept the
WhatsApp Business Terms, confirm you build software that lets *other* businesses use the WhatsApp API). This is
what unlocks Embedded Signup for your customers.

---

## 7. Submit for App Review **[you]** — App → **App Review → Permissions and Features**
Request **Advanced Access** for each permission. For each, paste the justification below and attach a screencast.

### `whatsapp_business_messaging` — justification (paste)
> Delta Connect is a customer-messaging platform that lets businesses send and receive WhatsApp messages with their own
> customers. After a business connects its own WhatsApp Business Account via Embedded Signup, our app uses
> `whatsapp_business_messaging` to send session and template messages the business composes (team-inbox replies
> and opt-in campaigns) and to receive inbound customer messages via webhook, displayed in the business's shared
> inbox. We do not message anyone the business has not obtained opt-in from.

### `whatsapp_business_management` — justification (paste)
> Delta Connect uses `whatsapp_business_management` to manage the business's own WhatsApp assets on their behalf: reading
> their phone numbers and quality rating, creating and syncing message templates for Meta approval, and
> subscribing the app to their WABA webhooks. All actions are initiated by the business owner inside our app for
> their own WABA connected through Embedded Signup.

### Screencast (record one per permission, ~1–2 min each)
Show the **real flow end-to-end** on your public URL:
1. Log in to Delta Connect → **Meta Setup** → click **Connect WhatsApp Business Account** (Embedded Signup) → complete
   Facebook login → pick a number → return connected. *(covers management: number read + webhook subscribe)*
2. **Templates** → create a template → **Submit** (management: template create) → show it PENDING.
3. **Team Inbox** → open a chat → send a reply; **Campaigns** → send a template to a test contact; show the
   inbound message arriving. *(covers messaging: send + receive)*
4. Briefly show **/privacy**, **/terms**, **/data-deletion**.

### Reviewer test instructions (paste)
> 1. Visit https://<frontend> and click **Log in** → use test account: `<email>` / `<password>`.
> 2. Go to **Meta Setup** and click **Connect WhatsApp Business Account** to run Embedded Signup with the
>    provided test WABA.
> 3. Open **Team Inbox**, send a message to the test number `<number>`, and observe the reply arrive in real time.
> 4. Create and submit a template under **Templates**.
> Privacy: https://<frontend>/privacy · Terms: https://<frontend>/terms · Deletion: https://<frontend>/data-deletion

Provide a **test user** (App Review → **Test Users**, or add reviewer roles) and a **test recipient number**
that is allowlisted on your WABA.

---

## 8. After approval **[you]**
- You'll have Advanced Access → any business can self-onboard through Embedded Signup in Meta Setup (the
  code already handles this once `META_APP_ID` / `META_CONFIG_ID` / `META_APP_SECRET` are set).
- Move your app to **Live** mode (toggle top of the App Dashboard).
- Each customer completes **their own** display-name approval + business verification for their number.

---

## Quick self-check before submitting
- [ ] Business verified
- [ ] App has a public HTTPS domain; policy pages load publicly
- [ ] Data Deletion callback returns `{url, confirmation_code}` (tested ✓) and is set in App Settings
- [ ] Deauthorize callback set under Facebook Login
- [ ] Webhook subscribed to `messages`; Embedded Signup Configuration ID set
- [ ] Tech Provider onboarding complete
- [ ] Screencasts recorded for both permissions on the live URL
- [ ] Test user + allowlisted test number provided
