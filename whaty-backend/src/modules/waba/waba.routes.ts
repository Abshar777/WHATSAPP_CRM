import { Router } from 'express';
import { config } from '../../config';
import { HttpError } from '../../lib/errors';
import { exchangeCodeForToken, subscribeAppToWaba } from '../../lib/graph';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { WabaAccount } from '../../models/waba-account.model';
import { connectWabaSchema, embeddedSignupSchema, type ConnectWabaInput, type EmbeddedSignupInput } from './waba.schemas';
import { storeWaba } from './waba.service';

export const wabaRoutes = Router();

wabaRoutes.use(requireAuth);

function statusPayload(account: InstanceType<typeof WabaAccount> | null) {
  if (!account || account.status !== 'CONNECTED') {
    return { connected: false as const };
  }
  return {
    connected: true as const,
    phoneNumberId: account.phoneNumberId,
    wabaId: account.wabaId,
    displayPhoneNumber: account.displayPhoneNumber,
    verifiedName: account.verifiedName,
    qualityRating: account.qualityRating,
    connectedAt: account.updatedAt,
  };
}

/** Connection status for the current org. Never exposes the access token. */
wabaRoutes.get('/status', async (req, res) => {
  const account = await WabaAccount.findOne({ orgId: req.user!.orgId });
  res.json(statusPayload(account));
});

/**
 * Manual connect (Meta Setup wizard): validates the credentials against the
 * Graph API before storing them, so a bad token/ID fails here — not on first send.
 */
wabaRoutes.post('/connect', requireRole('ADMIN', 'MANAGER'), validate(connectWabaSchema), async (req, res) => {
  const input = req.body as ConnectWabaInput;
  const account = await storeWaba(req.user!.orgId, input.phoneNumberId, input.accessToken, input.wabaId ?? null);
  res.status(201).json(statusPayload(account));
});

/** Tells the frontend whether Embedded Signup is available and with which Meta app. */
wabaRoutes.get('/embedded-config', (_req, res) => {
  res.json({
    enabled: Boolean(config.META_APP_ID && config.META_CONFIG_ID && config.META_APP_SECRET),
    appId: config.META_APP_ID || null,
    configId: config.META_CONFIG_ID || null,
    graphVersion: config.WHATSAPP_API_VERSION,
  });
});

/**
 * Self-service onboarding: exchange the Embedded Signup `code` for a business
 * token, subscribe our app to the WABA's webhooks, then store the connection.
 */
wabaRoutes.post('/embedded-signup', requireRole('ADMIN', 'MANAGER'), validate(embeddedSignupSchema), async (req, res) => {
  if (!config.META_APP_ID || !config.META_APP_SECRET) {
    throw new HttpError(400, 'Embedded Signup is not configured on this server (set META_APP_ID and META_APP_SECRET).');
  }
  const { code, phoneNumberId, wabaId } = req.body as EmbeddedSignupInput;

  const { access_token } = await exchangeCodeForToken(code, config.META_APP_ID, config.META_APP_SECRET);
  // Best-effort: inbound still needs the app subscribed, but a failure here shouldn't block the connect.
  await subscribeAppToWaba(wabaId, access_token).catch(() => undefined);

  const account = await storeWaba(req.user!.orgId, phoneNumberId, access_token, wabaId);
  res.status(201).json(statusPayload(account));
});

wabaRoutes.delete('/disconnect', requireRole('ADMIN'), async (req, res) => {
  await WabaAccount.deleteOne({ orgId: req.user!.orgId });
  res.json({ connected: false });
});

/** Webhook config Meta needs — surfaced so the Meta Setup page can display it. */
wabaRoutes.get('/webhook-config', async (req, res) => {
  res.json({
    path: '/api/webhooks/whatsapp',
    verifyToken: config.WHATSAPP_VERIFY_TOKEN,
    note: 'Expose the backend publicly (e.g. ngrok) and register <public-url>/api/webhooks/whatsapp in Meta App > WhatsApp > Configuration.',
  });
});
