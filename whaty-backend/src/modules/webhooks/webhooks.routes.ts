import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import { config } from '../../config';
import { handleWebhook } from './webhooks.service';

export const webhookRoutes = Router();

/** Meta verification handshake (GET) — echoes hub.challenge when the token matches. */
webhookRoutes.get('/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(String(challenge ?? ''));
    return;
  }
  res.status(403).send('Forbidden');
});

/** X-Hub-Signature-256 check over the raw body. Skipped unless META_APP_SECRET is set. */
function verifySignature(req: Request): boolean {
  if (!config.META_APP_SECRET) return true;

  const signature = req.headers['x-hub-signature-256'];
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (typeof signature !== 'string' || !rawBody) return false;

  const expected = `sha256=${createHmac('sha256', config.META_APP_SECRET).update(rawBody).digest('hex')}`;
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Inbound events (POST). Always 200 after processing so Meta does not retry-storm. */
webhookRoutes.post('/whatsapp', async (req, res) => {
  if (!verifySignature(req)) {
    res.status(403).json({ received: false });
    return;
  }

  try {
    await handleWebhook(req.body);
  } catch (err) {
    // Log but still ack — the raw event is stored in webhook_events for replay.
    console.error('[webhook] processing failed', err);
  }
  res.status(200).json({ received: true });
});
