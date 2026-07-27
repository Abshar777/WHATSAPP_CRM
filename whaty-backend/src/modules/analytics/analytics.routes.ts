import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as analytics from './analytics.service';

export const analyticsRoutes = Router();

analyticsRoutes.use(requireAuth);

analyticsRoutes.get('/analytics/overview', async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 30, 7), 90);
  res.json(await analytics.getOverview(req.user!.orgId, days));
});
