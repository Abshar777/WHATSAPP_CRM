import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import type { ConversationStatus } from '../../models/conversation.model';
import { sendMessageSchema, sendToConversationSchema } from './messages.schemas';
import * as messages from './messages.service';

export const messagesRoutes = Router();

messagesRoutes.use(requireAuth);

messagesRoutes.post('/messages/send', validate(sendMessageSchema), async (req, res) => {
  res.status(201).json(await messages.sendMessage(req.user!.orgId, req.body));
});

messagesRoutes.get('/conversations', async (req, res) => {
  const status = req.query.status as ConversationStatus | undefined;
  let assignee = req.query.assignee as string | undefined;
  if (assignee === 'me') assignee = req.user!.userId;
  res.json(await messages.listConversations(req.user!.orgId, { status, assignee }));
});

messagesRoutes.get('/conversations/:id/messages', async (req, res) => {
  res.json(await messages.listMessages(req.user!.orgId, String(req.params.id)));
});

messagesRoutes.post('/conversations/:id/send', validate(sendToConversationSchema), async (req, res) => {
  res.status(201).json(await messages.sendToConversation(req.user!.orgId, String(req.params.id), req.body));
});
