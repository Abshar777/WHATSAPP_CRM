import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { updateRoutingSchema } from './routing.schemas';
import * as routing from './routing.service';

export const routingRoutes = Router();

routingRoutes.use(requireAuth);

routingRoutes.get('/routing', async (req, res) => {
  res.json(await routing.getConfig(req.user!.orgId));
});

routingRoutes.put('/routing', requireRole('ADMIN', 'MANAGER'), validate(updateRoutingSchema), async (req, res) => {
  res.json(await routing.updateConfig(req.user!.orgId, req.body));
});
