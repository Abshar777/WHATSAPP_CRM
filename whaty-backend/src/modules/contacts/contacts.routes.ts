import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  bulkContactsSchema,
  createContactSchema,
  createPhonebookSchema,
  importContactsSchema,
  updatePhonebookSchema,
} from './contacts.schemas';
import * as contacts from './contacts.service';

export const contactsRoutes = Router();

contactsRoutes.use(requireAuth);

// ---- Phonebooks ----
contactsRoutes.get('/phonebooks', async (req, res) => {
  res.json(await contacts.listPhonebooks(req.user!.orgId));
});

contactsRoutes.post('/phonebooks', validate(createPhonebookSchema), async (req, res) => {
  res.status(201).json(await contacts.createPhonebook(req.user!.orgId, req.body.name, req.body.description));
});

contactsRoutes.patch('/phonebooks/:id', validate(updatePhonebookSchema), async (req, res) => {
  res.json(await contacts.updatePhonebook(req.user!.orgId, String(req.params.id), req.body));
});

contactsRoutes.delete('/phonebooks/:id', async (req, res) => {
  res.json(await contacts.deletePhonebook(req.user!.orgId, String(req.params.id)));
});

// ---- Contacts ----
contactsRoutes.get('/contacts', async (req, res) => {
  res.json(
    await contacts.listContacts(req.user!.orgId, {
      phonebookId: req.query.phonebookId as string | undefined,
      search: req.query.search as string | undefined,
      stage: req.query.stage as string | undefined,
      tag: req.query.tag as string | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    }),
  );
});

contactsRoutes.post('/contacts', validate(createContactSchema), async (req, res) => {
  res.status(201).json(await contacts.createContact(req.user!.orgId, req.body));
});

contactsRoutes.delete('/contacts/:id', async (req, res) => {
  res.json(await contacts.deleteContact(req.user!.orgId, String(req.params.id)));
});

contactsRoutes.post('/contacts/bulk', validate(bulkContactsSchema), async (req, res) => {
  res.json(await contacts.bulkAction(req.user!.orgId, req.body));
});

// ---- CSV ----
contactsRoutes.post('/contacts/import', validate(importContactsSchema), async (req, res) => {
  res.json(await contacts.importCsv(req.user!.orgId, req.body.csv, req.body.phonebookId));
});

contactsRoutes.get('/contacts/export', async (req, res) => {
  const csv = await contacts.exportCsv(req.user!.orgId, req.query.phonebookId as string | undefined);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
  res.send(csv);
});
