import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createBroadcastSchema } from './campaigns.schemas';
import * as campaigns from './campaigns.service';

export const campaignsRoutes = Router();

campaignsRoutes.use(requireAuth);

campaignsRoutes.get('/broadcasts', async (req, res) => {
  res.json(await campaigns.listBroadcasts(req.user!.orgId));
});

campaignsRoutes.get('/broadcasts/estimate', async (req, res) => {
  res.json(await campaigns.estimateRecipients(req.user!.orgId, (req.query.phonebookId as string) || null));
});

campaignsRoutes.get('/broadcasts/:id', async (req, res) => {
  res.json(await campaigns.getBroadcast(req.user!.orgId, String(req.params.id)));
});

campaignsRoutes.post('/broadcasts', validate(createBroadcastSchema), async (req, res) => {
  res.status(201).json(await campaigns.createBroadcast(req.user!.orgId, req.body));
});

campaignsRoutes.post('/broadcasts/:id/launch', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await campaigns.launchBroadcast(req.user!.orgId, String(req.params.id)));
});
