import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createRuleSchema, updateRuleSchema } from './rules.schemas';
import * as rules from './rules.service';

export const rulesRoutes = Router();

rulesRoutes.use(requireAuth);

rulesRoutes.get('/automation-rules', async (req, res) => {
  res.json(await rules.listRules(req.user!.orgId));
});

rulesRoutes.post('/automation-rules', requireRole('ADMIN', 'MANAGER'), validate(createRuleSchema), async (req, res) => {
  res.status(201).json(await rules.createRule(req.user!.orgId, req.body));
});

rulesRoutes.put('/automation-rules/:id', requireRole('ADMIN', 'MANAGER'), validate(updateRuleSchema), async (req, res) => {
  res.json(await rules.updateRule(req.user!.orgId, String(req.params.id), req.body));
});

rulesRoutes.patch('/automation-rules/:id/toggle', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await rules.toggleRule(req.user!.orgId, String(req.params.id)));
});

rulesRoutes.delete('/automation-rules/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await rules.deleteRule(req.user!.orgId, String(req.params.id)));
});
