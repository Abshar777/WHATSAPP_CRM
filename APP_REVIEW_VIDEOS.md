# Recording the 2 Meta App Review videos — Delta Connect

Meta requires **two separate screen recordings**, one per permission. Record them on the **live URL**
(`https://connect.deltadigitalacademy.com`) — a reviewer must see a real, deployed app.

---

## Before you hit record (do these once)

1. **Connect a WhatsApp number.** Log in → **Meta Setup** → the status chip must say **● Connected**.
   If it doesn't, connect it first (that itself is not part of the video).
2. **Allowlist your test recipient.** If you're on a Meta *test* number, it can only message numbers you've
   added: Meta app → **WhatsApp → API Setup → "To" number list** → add your own WhatsApp number and verify it.
   *Skipping this is the #1 reason the send fails on camera.*
3. **Have WhatsApp open** on your phone or at `web.whatsapp.com`, logged in as the recipient.
4. **Recorder:** Windows **Win + G** (Xbox Game Bar → Capture → Record), or OBS. Record the **whole screen**,
   not just one window, so the browser URL bar is visible.
5. Close unrelated tabs/notifications. No audio narration is needed.

---

## 🎥 Video A — `whatsapp_business_messaging`
**What Meta wants:** your app sending a message, **and** the WhatsApp app receiving that same message.
Target length ~60–90s. One continuous take.

1. **Start recording.**
2. Browser → go to `https://connect.deltadigitalacademy.com/login` — pause ~2s so the **URL bar is readable**.
3. Log in with your admin account.
4. Click **Meta Setup**. Pause on the **● Connected** chip, the display phone number and verified name.
5. Scroll to **Test message**. Type your allowlisted WhatsApp number → click **Send test**.
   - Wait for the green **✓ Sent** result line to appear. Pause ~3s on it.
   - *(Alternative: **Team Inbox** → open a chat → type a reply → Send, and show the ✓ delivery tick.)*
6. **Switch to WhatsApp** (phone screen or `web.whatsapp.com`) **in the same recording**.
7. Show the message **arriving in the chat**. Pause ~3s so the message text is clearly readable.
8. **Stop recording.**

✅ Must be visible: your app's URL, the send action, and the identical message inside WhatsApp.
❌ Don't cut between two clips — Meta wants to see it is genuinely the same message.

---

## 🎥 Video B — `whatsapp_business_management`
**What Meta wants:** an API call that manages the business's WhatsApp assets — creating a message template.
Target length ~45–90s. Separate, unique video.

1. **Start recording.**
2. Show the browser at `https://connect.deltadigitalacademy.com` (logged in).
3. Click **Templates** → **Create Template**.
4. Fill the form on camera:
   - **Name:** `order_update_demo` (lowercase + underscores only)
   - **Category:** Utility · **Language:** English (US)
   - **Body:** `Hello {{1}}, your order {{2}} has been shipped. Thank you for choosing us.`
5. Click through **Next / Review** → click **Submit**.
   *(This is the real Graph API `message_templates` call — the management action Meta is looking for.)*
6. Go to **Library** and pause ~3s on the new template showing status **PENDING**.
7. *(Optional, strengthens it)* Click **Sync from Meta** to show status being read back from Meta.
8. **Stop recording.**

✅ Must be visible: the template being created **and submitted**, plus its resulting status.

---

## Upload them
Meta app → **App Review → Permissions and Features** → **Edit App Review** → attach:
- Video A → `whatsapp_business_messaging`
- Video B → `whatsapp_business_management`

Paste the justification text for each from `META_APP_REVIEW.md`, add the reviewer test steps
(login URL + a test account + the allowlisted number), and submit.

---

## Common rejection reasons — avoid these
| Mistake | Fix |
|---|---|
| Recorded on `localhost` | Use the live domain, URL bar visible |
| WhatsApp receiving side not shown | Both sides must be in Video A |
| Same video used for both permissions | They must be two distinct recordings |
| Send failed on camera | Allowlist the recipient number first |
| Template name has spaces/capitals | Use `lowercase_with_underscores` |
| No test credentials given to the reviewer | Provide a working login in the submission notes |
