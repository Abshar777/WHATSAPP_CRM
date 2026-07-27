import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { connectIntegrationSchema, updateIntegrationSchema } from './integrations.schemas';
import * as integrations from './integrations.service';

export const integrationsRoutes = Router();

integrationsRoutes.use(requireAuth);

integrationsRoutes.get('/integrations', async (req, res) => {
  res.json(await integrations.listIntegrations(req.user!.orgId));
});

integrationsRoutes.post(
  '/integrations',
  requireRole('ADMIN', 'MANAGER'),
  validate(connectIntegrationSchema),
  async (req, res) => {
    res.status(201).json(await integrations.connectIntegration(req.user!.orgId, req.body));
  },
);

integrationsRoutes.patch(
  '/integrations/:type',
  requireRole('ADMIN', 'MANAGER'),
  validate(updateIntegrationSchema),
  async (req, res) => {
    res.json(await integrations.updateIntegration(req.user!.orgId, String(req.params.type), req.body));
  },
);

integrationsRoutes.delete('/integrations/:type', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await integrations.disconnectIntegration(req.user!.orgId, String(req.params.type)));
});
