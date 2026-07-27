import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createApiKeySchema } from './api-keys.schemas';
import * as keys from './api-keys.service';

export const apiKeysRoutes = Router();

apiKeysRoutes.use(requireAuth);

apiKeysRoutes.get('/api-keys', async (req, res) => {
  res.json(await keys.listKeys(req.user!.orgId));
});

apiKeysRoutes.post('/api-keys', requireRole('ADMIN'), validate(createApiKeySchema), async (req, res) => {
  res.status(201).json(await keys.createKey(req.user!.orgId, req.body.name));
});

apiKeysRoutes.delete('/api-keys/:id', requireRole('ADMIN'), async (req, res) => {
  res.json(await keys.revokeKey(req.user!.orgId, String(req.params.id)));
});
