import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createTemplateSchema } from './templates.schemas';
import * as templates from './templates.service';

export const templatesRoutes = Router();

templatesRoutes.use(requireAuth);

templatesRoutes.get('/templates', async (req, res) => {
  res.json(await templates.listTemplates(req.user!.orgId));
});

templatesRoutes.post('/templates', validate(createTemplateSchema), async (req, res) => {
  res.status(201).json(await templates.createTemplate(req.user!.orgId, req.body));
});

templatesRoutes.post('/templates/:id/submit', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await templates.submitTemplate(req.user!.orgId, String(req.params.id)));
});

templatesRoutes.post('/templates/sync', async (req, res) => {
  res.json(await templates.syncTemplates(req.user!.orgId));
});

templatesRoutes.delete('/templates/:id', async (req, res) => {
  res.json(await templates.deleteTemplate(req.user!.orgId, String(req.params.id)));
});
