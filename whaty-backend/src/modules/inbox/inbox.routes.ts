import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { addNoteSchema, updateContactSchema, updateConversationSchema } from './inbox.schemas';
import * as inbox from './inbox.service';

export const inboxRoutes = Router();

inboxRoutes.use(requireAuth);

inboxRoutes.patch('/conversations/:id', validate(updateConversationSchema), async (req, res) => {
  // Resolve the "me" shortcut so the frontend can assign-to-self without knowing its userId.
  const body = { ...req.body };
  if (body.assignedUserId === 'me') body.assignedUserId = req.user!.userId;
  res.json(await inbox.updateConversation(req.user!.orgId, String(req.params.id), body));
});

inboxRoutes.post('/conversations/:id/read', async (req, res) => {
  res.json(await inbox.markRead(req.user!.orgId, String(req.params.id)));
});

inboxRoutes.get('/conversations/:id/notes', async (req, res) => {
  res.json(await inbox.listNotes(req.user!.orgId, String(req.params.id)));
});

inboxRoutes.post('/conversations/:id/notes', validate(addNoteSchema), async (req, res) => {
  res.status(201).json(
    await inbox.addNote(req.user!.orgId, String(req.params.id), { userId: req.user!.userId, name: req.user!.email }, req.body.body),
  );
});

inboxRoutes.get('/contacts/:id', async (req, res) => {
  res.json(await inbox.getContact(req.user!.orgId, String(req.params.id)));
});

inboxRoutes.patch('/contacts/:id', validate(updateContactSchema), async (req, res) => {
  res.json(await inbox.updateContact(req.user!.orgId, String(req.params.id), req.body));
});
