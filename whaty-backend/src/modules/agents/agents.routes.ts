import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createAgentSchema, updateAgentSchema } from './agents.schemas';
import * as agents from './agents.service';

export const agentsRoutes = Router();

agentsRoutes.use(requireAuth);

agentsRoutes.get('/agents', async (req, res) => {
  res.json(await agents.listAgents(req.user!.orgId));
});

agentsRoutes.get('/agents/summary', async (req, res) => {
  res.json(await agents.agentSummary(req.user!.orgId));
});

agentsRoutes.post('/agents', requireRole('ADMIN'), validate(createAgentSchema), async (req, res) => {
  res.status(201).json(await agents.createAgent(req.user!.orgId, req.body));
});

agentsRoutes.patch('/agents/:id', requireRole('ADMIN'), validate(updateAgentSchema), async (req, res) => {
  res.json(await agents.updateAgent(req.user!.orgId, req.user!.userId, String(req.params.id), req.body));
});

agentsRoutes.delete('/agents/:id', requireRole('ADMIN'), async (req, res) => {
  res.json(await agents.deleteAgent(req.user!.orgId, req.user!.userId, String(req.params.id)));
});
