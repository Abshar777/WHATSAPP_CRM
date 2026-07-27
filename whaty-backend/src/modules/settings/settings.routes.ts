import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { conversationalSchema, protectionSchema, updateSettingsSchema } from './settings.schemas';
import * as settings from './settings.service';

export const settingsRoutes = Router();

settingsRoutes.use(requireAuth);

settingsRoutes.get('/settings', async (req, res) => {
  res.json(await settings.getSettings(req.user!.orgId));
});

settingsRoutes.put('/settings', requireRole('ADMIN', 'MANAGER'), validate(updateSettingsSchema), async (req, res) => {
  res.json(await settings.updateSettings(req.user!.orgId, req.body));
});

// Phase 11 — Conversational Components
settingsRoutes.get('/settings/conversational', async (req, res) => {
  res.json(await settings.getConversational(req.user!.orgId));
});
settingsRoutes.put('/settings/conversational', requireRole('ADMIN', 'MANAGER'), validate(conversationalSchema), async (req, res) => {
  res.json(await settings.updateConversational(req.user!.orgId, req.body));
});

// Phase 11 — Protection Mode
settingsRoutes.get('/settings/protection', async (req, res) => {
  res.json(await settings.getProtection(req.user!.orgId));
});
settingsRoutes.put('/settings/protection', requireRole('ADMIN', 'MANAGER'), validate(protectionSchema), async (req, res) => {
  res.json(await settings.updateProtection(req.user!.orgId, req.body));
});
