import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as billing from './billing.service';

export const billingRoutes = Router();

billingRoutes.use(requireAuth);

billingRoutes.get('/billing', async (req, res) => {
  res.json(await billing.getBilling(req.user!.orgId));
});

const changePlanSchema = z.object({ planId: z.string() });
billingRoutes.post('/billing/plan', requireRole('ADMIN'), validate(changePlanSchema), async (req, res) => {
  res.json(await billing.changePlan(req.user!.orgId, req.body.planId));
});

const seatsSchema = z.object({ extraSeats: z.number().int().min(0).max(500) });
billingRoutes.post('/billing/seats', requireRole('ADMIN'), validate(seatsSchema), async (req, res) => {
  res.json(await billing.setExtraSeats(req.user!.orgId, req.body.extraSeats));
});
