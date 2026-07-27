import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createFlowSchema, submitFlowSchema, updateFlowSchema } from './flows.schemas';
import * as flows from './flows.service';

export const flowsRoutes = Router();

flowsRoutes.use(requireAuth);

flowsRoutes.get('/flows', async (req, res) => {
  res.json(await flows.listFlows(req.user!.orgId));
});
flowsRoutes.post('/flows', requireRole('ADMIN', 'MANAGER'), validate(createFlowSchema), async (req, res) => {
  res.status(201).json(await flows.createFlow(req.user!.orgId, req.body));
});
flowsRoutes.put('/flows/:id', requireRole('ADMIN', 'MANAGER'), validate(updateFlowSchema), async (req, res) => {
  res.json(await flows.updateFlow(req.user!.orgId, String(req.params.id), req.body));
});
flowsRoutes.delete('/flows/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await flows.deleteFlow(req.user!.orgId, String(req.params.id)));
});

// Record a submission (in production this arrives from Meta's Flow data-exchange).
flowsRoutes.post('/flows/:id/submit', validate(submitFlowSchema), async (req, res) => {
  res.status(201).json(await flows.submitFlow(req.user!.orgId, String(req.params.id), req.body.data, req.body.contactId));
});

flowsRoutes.get('/flow-submissions', async (req, res) => {
  const flowId = typeof req.query.flowId === 'string' ? req.query.flowId : undefined;
  res.json(await flows.listSubmissions(req.user!.orgId, flowId));
});
