# Delta Connect — App Review submission guide

App: **whtssap_api** · WABA `1349707084011692` · Number **+971 50 810 2167** ("Delta")

## Videos to upload

| Permission | File | Shows |
|---|---|---|
| `whatsapp_business_messaging` | **1-UPLOAD-whatsapp_business_messaging.mp4** | App sends a message → **WhatsApp on the phone receives it** |
| `whatsapp_business_management` | **2-UPLOAD-whatsapp_business_management.mp4** | Template created → submitted to Meta → **PENDING** → Sync from Meta |
| `business_management` | **3-UPLOAD-business_management.mp4** | A business **connects its own WABA**; app validates with Meta and reads back its assets |
| `public_profile` | *(no video required)* | Tick the agreement only |

All three: 1280×918, male voiceover, burned-in subtitles, live-URL banner, real API calls.

---

## Field-by-field

### Business Description (one line, all permissions)
```
Delta Connect is a WhatsApp Business CRM that lets businesses manage sales and support conversations on their own WhatsApp Business number.
```

### `whatsapp_business_messaging` → description
See `NARRATION-SCRIPTS.md` companion text, or paste the description supplied in chat covering:
usage (team inbox replies inside the 24-hour window, approved templates outside it, inbound via
webhook, media), value (shared inbox for the whole team), necessity (core function), and compliance
(opt-in only, STOP/UNSUBSCRIBE honoured automatically).

### `whatsapp_business_management` → description
Covers: reading the business's phone numbers/display name/quality rating, creating and submitting
message templates to Meta, syncing approval status, subscribing the app to their WABA webhooks —
all initiated by the business owner for their own WABA.

### `business_management` → description
Covers: during Facebook Login for Business / Embedded Signup, identifying the Business Portfolio the
user selects and the WABA it owns, so the WABA can be linked to their workspace, webhooks
subscribed, and asset health displayed. Without it, self-service onboarding is impossible.

### `public_profile`
Agreement checkbox only.

---

## Reviewer instructions (paste into the Reviewer instructions tab)
```
Live app: https://connect.deltadigitalacademy.com/login
Test login: metareview@deltatradinghub.com / DeltaReview#2026

1. Log in and open "Meta Setup". The business's own WhatsApp Business Account
   (+971 50 810 2167, "Delta") is connected, quality rating GREEN.
2. Under "Test message" enter +91 8606924500 and click "Send test". The app
   calls the Cloud API /messages endpoint and displays the returned message ID.
   Delivery to WhatsApp is shown in the messaging screencast.
3. Open "Templates" > "Create Template", complete the wizard and submit. This
   calls the Graph API /message_templates endpoint; the template appears with
   status PENDING. "Sync from Meta" reads the status back.
4. "Disconnect" then re-connect on Meta Setup demonstrates the onboarding flow
   in which a business links its own WhatsApp Business Account.

Privacy Policy:  https://connect.deltadigitalacademy.com/privacy
Terms of Service: https://connect.deltadigitalacademy.com/terms
Data Deletion:    https://connect.deltadigitalacademy.com/data-deletion
```

## Data handling tab
Declare: we collect message content, phone numbers and contact details; used solely to provide the
messaging service to the connecting business; **not sold or shared for advertising**; deletable on
request via the data-deletion endpoint and status page.

---

## Pre-submit checklist
- [ ] App icon uploaded, **Privacy Policy URL = https://connect.deltadigitalacademy.com/privacy**, Category = Business and Pages
- [ ] Data Deletion Request URL = `https://connect-api.deltadigitalacademy.com/api/fb/data-deletion`
- [ ] Deauthorize callback = `https://connect-api.deltadigitalacademy.com/api/fb/deauthorize`
- [ ] All 4 permissions show green ticks on every requirement
- [ ] Correct video attached to each permission (do not mix them up)
- [ ] Reviewer credentials included
- [ ] Business verification: Approved ✅ (already done)

## After approval
Set `META_APP_ID`, `META_CONFIG_ID`, `META_APP_SECRET` on the backend → the "Connect WhatsApp
Business Account" button in Meta Setup activates and clients can self-onboard.
**Then rotate the WhatsApp access token and change the reviewer password.**
