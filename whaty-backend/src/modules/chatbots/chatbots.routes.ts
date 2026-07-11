import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createChatbotSchema, fromTemplateSchema, simulateSchema, updateChatbotSchema } from './chatbots.schemas';
import * as chatbots from './chatbots.service';

export const chatbotsRoutes = Router();

chatbotsRoutes.use(requireAuth);

// Prebuilt catalog (static — must precede the /:id routes).
chatbotsRoutes.get('/chatbots/templates', (_req, res) => {
  res.json(chatbots.listPrebuilt());
});

// Ad-hoc simulation from the editor (no saved bot).
chatbotsRoutes.post('/chatbots/simulate', validate(simulateSchema), async (req, res) => {
  res.json(await chatbots.simulate(req.user!.orgId, null, req.body));
});

chatbotsRoutes.get('/chatbots', async (req, res) => {
  res.json(await chatbots.listChatbots(req.user!.orgId));
});

chatbotsRoutes.post('/chatbots', requireRole('ADMIN', 'MANAGER'), validate(createChatbotSchema), async (req, res) => {
  res.status(201).json(await chatbots.createChatbot(req.user!.orgId, req.body));
});

chatbotsRoutes.post('/chatbots/from-template', requireRole('ADMIN', 'MANAGER'), validate(fromTemplateSchema), async (req, res) => {
  res.status(201).json(await chatbots.createFromTemplate(req.user!.orgId, req.body.key));
});

chatbotsRoutes.get('/chatbots/:id', async (req, res) => {
  res.json(await chatbots.getChatbot(req.user!.orgId, String(req.params.id)));
});

chatbotsRoutes.put('/chatbots/:id', requireRole('ADMIN', 'MANAGER'), validate(updateChatbotSchema), async (req, res) => {
  res.json(await chatbots.updateChatbot(req.user!.orgId, String(req.params.id), req.body));
});

chatbotsRoutes.patch('/chatbots/:id/toggle', requireRole('ADMIN', 'MANAGER'), validate(z.object({ enabled: z.boolean() })), async (req, res) => {
  res.json(await chatbots.toggleChatbot(req.user!.orgId, String(req.params.id), req.body.enabled));
});

chatbotsRoutes.post('/chatbots/:id/simulate', validate(simulateSchema), async (req, res) => {
  res.json(await chatbots.simulate(req.user!.orgId, String(req.params.id), req.body));
});

chatbotsRoutes.delete('/chatbots/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await chatbots.deleteChatbot(req.user!.orgId, String(req.params.id)));
});
