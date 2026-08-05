import express, { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { config } from '../../config';
import { parseSignedRequest } from '../../lib/signed-request';
import { DeletionRequest } from '../../models/deletion-request.model';

/**
 * Facebook platform callbacks required by Meta App Review:
 *  - Data Deletion Request callback  (POST /api/fb/data-deletion)
 *  - Deauthorize callback            (POST /api/fb/deauthorize)
 *  - Public status lookup            (GET  /api/fb/data-deletion/:code)
 * These are called by Meta (not the browser), so they are unauthenticated and
 * verified via the app-secret-signed `signed_request` body.
 */
export const facebookRoutes = Router();
const form = express.urlencoded({ extended: false });

facebookRoutes.post('/fb/data-deletion', form, async (req, res) => {
  const data = parseSignedRequest(String(req.body?.signed_request ?? ''), config.META_APP_SECRET);
  if (!data) return res.status(400).json({ error: 'Invalid signed_request' });

  const code = randomBytes(12).toString('hex');
  // We store business/WhatsApp-account data, not the Facebook user's personal
  // profile, so there is no per-user personal data to purge — the request is
  // recorded and marked complete, and the user can confirm it at the status URL.
  await DeletionRequest.create({ code, fbUserId: data.user_id ?? null, status: 'completed', completedAt: new Date() });

  res.json({
    url: `${config.PUBLIC_APP_URL}/data-deletion?code=${code}`,
    confirmation_code: code,
  });
});

facebookRoutes.get('/fb/data-deletion/:code', async (req, res) => {
  const d = await DeletionRequest.findOne({ code: String(req.params.code) });
  if (!d) return res.status(404).json({ status: 'not_found' });
  res.json({ status: d.status, requestedAt: d.createdAt, completedAt: d.completedAt });
});

facebookRoutes.post('/fb/deauthorize', form, async (req, res) => {
  const data = parseSignedRequest(String(req.body?.signed_request ?? ''), config.META_APP_SECRET);
  // The user removed the app from their Facebook account. Nothing to revoke
  // server-side beyond acknowledging — a business's WhatsApp connection stays
  // until they disconnect it in Delta Connect (Meta Setup → Disconnect).
  // eslint-disable-next-line no-console
  console.log('[facebook] deauthorize callback for user', data?.user_id ?? 'unknown');
  res.sendStatus(200);
});
