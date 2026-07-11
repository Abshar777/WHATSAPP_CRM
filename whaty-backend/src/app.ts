import cors from 'cors';
import express from 'express';
import { config } from './config';
import { errorHandler } from './middleware/error';
import { authRoutes } from './modules/auth/auth.routes';
import { campaignsRoutes } from './modules/campaigns/campaigns.routes';
import { chatbotsRoutes } from './modules/chatbots/chatbots.routes';
import { contactsRoutes } from './modules/contacts/contacts.routes';
import { inboxRoutes } from './modules/inbox/inbox.routes';
import { messagesRoutes } from './modules/messages/messages.routes';
import { templatesRoutes } from './modules/templates/templates.routes';
import { usersRoutes } from './modules/users/users.routes';
import { wabaRoutes } from './modules/waba/waba.routes';
import { webhookRoutes } from './modules/webhooks/webhooks.routes';

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.FRONTEND_URL, credentials: true }));
  app.use(
    express.json({
      limit: '2mb',
      // Keep the raw body for X-Hub-Signature-256 webhook verification.
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });
  api.use('/auth', authRoutes);
  api.use('/users', usersRoutes);
  api.use('/waba', wabaRoutes);
  api.use('/webhooks', webhookRoutes);
  api.use('/', messagesRoutes); // /messages/send, /conversations
  // Contacts registered before inbox so /contacts/export isn't captured by inbox's /contacts/:id.
  api.use('/', contactsRoutes); // phonebooks, contacts list/create/import/export/bulk
  api.use('/', templatesRoutes); // template wizard + Meta submission
  api.use('/', campaignsRoutes); // broadcasts + queue launch
  api.use('/', chatbotsRoutes); // chatbots, flow builder, simulate
  api.use('/', inboxRoutes); // conversation mgmt, notes, contact get/update

  app.use('/api', api);

  app.use((_req, res) => {
    res.status(404).json({ statusCode: 404, message: 'Not found' });
  });
  app.use(errorHandler);

  return app;
}
