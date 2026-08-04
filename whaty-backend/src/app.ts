import cors from 'cors';
import express from 'express';
import { config } from './config';
import { errorHandler } from './middleware/error';
import { agentsRoutes } from './modules/agents/agents.routes';
import { analyticsRoutes } from './modules/analytics/analytics.routes';
import { apiKeysRoutes } from './modules/api-keys/api-keys.routes';
import { authRoutes } from './modules/auth/auth.routes';
import { rulesRoutes } from './modules/automation-rules/rules.routes';
import { billingRoutes } from './modules/billing/billing.routes';
import { catalogRoutes } from './modules/catalog/catalog.routes';
import { clinicRoutes } from './modules/clinic/clinic.routes';
import { facebookRoutes } from './modules/facebook/facebook.routes';
import { flowsRoutes } from './modules/flows/flows.routes';
import { integrationsRoutes } from './modules/integrations/integrations.routes';
import { publicApiRoutes } from './modules/public-api/public.routes';
import { campaignsRoutes } from './modules/campaigns/campaigns.routes';
import { chatbotsRoutes } from './modules/chatbots/chatbots.routes';
import { contactsRoutes } from './modules/contacts/contacts.routes';
import { inboxRoutes } from './modules/inbox/inbox.routes';
import { messagesRoutes } from './modules/messages/messages.routes';
import { routingRoutes } from './modules/routing/routing.routes';
import { settingsRoutes } from './modules/settings/settings.routes';
import { templatesRoutes } from './modules/templates/templates.routes';
import { usersRoutes } from './modules/users/users.routes';
import { wabaRoutes } from './modules/waba/waba.routes';
import { webhookRoutes } from './modules/webhooks/webhooks.routes';

export function createApp() {
  const app = express();

  // Reflect the configured frontend origin plus any localhost/127.0.0.1 dev origin,
  // so the app works whether opened at localhost:3000 or 127.0.0.1:3000.
  app.use(
    cors({
      origin: (origin, cb) => {
        if (
          !origin ||
          origin === config.FRONTEND_URL ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return cb(null, true);
        }
        cb(null, false);
      },
      credentials: true,
    }),
  );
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
  api.use('/', facebookRoutes); // Facebook data-deletion / deauthorize callbacks (public, signed)
  // Phase 9 public API (API-key auth). MUST be mounted before the '/'-mounted
  // routers below — their router-level requireAuth would otherwise shadow it.
  api.use('/public/v1', publicApiRoutes);
  api.use('/', messagesRoutes); // /messages/send, /conversations
  // Contacts registered before inbox so /contacts/export isn't captured by inbox's /contacts/:id.
  api.use('/', contactsRoutes); // phonebooks, contacts list/create/import/export/bulk
  api.use('/', templatesRoutes); // template wizard + Meta submission
  api.use('/', campaignsRoutes); // broadcasts + queue launch
  api.use('/', chatbotsRoutes); // chatbots, flow builder, simulate
  api.use('/', inboxRoutes); // conversation mgmt, notes, contact get/update
  api.use('/', agentsRoutes); // Phase 7: agent management + presence + stats
  api.use('/', routingRoutes); // Phase 7: auto-assignment / routing config
  api.use('/', rulesRoutes); // Phase 7: trigger→action automation rules
  api.use('/', analyticsRoutes); // Phase 8: analytics aggregations
  api.use('/', billingRoutes); // Phase 8: subscriptions, usage, seats
  api.use('/', settingsRoutes); // Phase 8: org profile + notifications
  api.use('/', apiKeysRoutes); // Phase 9: manage API keys
  api.use('/', integrationsRoutes); // Phase 9: third-party integrations
  api.use('/', catalogRoutes); // Phase 10: e-commerce catalog + orders
  api.use('/', flowsRoutes); // Phase 11: WhatsApp Flows + submissions
  api.use('/', clinicRoutes); // Phase 11: Clinic CRM vertical

  app.use('/api', api);

  app.use((_req, res) => {
    res.status(404).json({ statusCode: 404, message: 'Not found' });
  });
  app.use(errorHandler);

  return app;
}
