import { Router } from 'express';
import { z } from 'zod';
import { requireApiKey } from '../../middleware/api-key';
import { validate } from '../../middleware/validate';
import { sendMessage } from '../messages/messages.service';
import { sendMessageSchema } from '../messages/messages.schemas';
import * as pub from './public.service';

/**
 * Public REST API (v1) — authenticated by API key (X-API-Key or Bearer),
 * NOT the dashboard JWT. Mounted at /api/public/v1.
 */
export const publicApiRoutes = Router();

publicApiRoutes.use(requireApiKey);

const createContactSchema = z.object({
  waPhone: z.string().regex(/^\d{7,15}$/, 'E.164 digits without +'),
  name: z.string().max(120).optional(),
  tags: z.array(z.string()).optional(),
  attributes: z.record(z.unknown()).optional(),
});

publicApiRoutes.get('/me', async (req, res) => {
  res.json(await pub.apiMe(req.apiOrgId!));
});

publicApiRoutes.get('/contacts', async (req, res) => {
  const limit = Number(req.query.limit) || 50;
  res.json(await pub.apiListContacts(req.apiOrgId!, limit));
});

publicApiRoutes.post('/contacts', validate(createContactSchema), async (req, res) => {
  res.status(201).json(await pub.apiCreateContact(req.apiOrgId!, req.body));
});

publicApiRoutes.post('/messages', validate(sendMessageSchema), async (req, res) => {
  res.status(201).json(await sendMessage(req.apiOrgId!, req.body));
});
