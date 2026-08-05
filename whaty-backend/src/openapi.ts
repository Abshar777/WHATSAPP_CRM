/**
 * Generates openapi.json from the zod schemas so the frontend can run
 * `npm run generate:types` (openapi-typescript) against it.
 * Run with: bun run generate:openapi
 */
import { OpenApiGeneratorV3, OpenAPIRegistry, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

extendZodWithOpenApi(z);

// Import after extending zod so .openapi() is available if schemas adopt it later.
const { registerSchema, loginSchema, refreshSchema } = await import('./modules/auth/auth.schemas');
const { connectWabaSchema } = await import('./modules/waba/waba.schemas');
const { sendMessageSchema } = await import('./modules/messages/messages.schemas');

const registry = new OpenAPIRegistry();

const bearerAuth = registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const tokenResponse = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: z.object({ id: z.string(), orgId: z.string(), role: z.string(), email: z.string() }),
});

const wabaStatusResponse = z.object({
  connected: z.boolean(),
  phoneNumberId: z.string().optional(),
  wabaId: z.string().nullable().optional(),
  displayPhoneNumber: z.string().nullable().optional(),
  verifiedName: z.string().nullable().optional(),
  qualityRating: z.string().nullable().optional(),
});

const sendMessageResponse = z.object({
  id: z.string(),
  conversationId: z.string(),
  contactId: z.string(),
  to: z.string(),
  type: z.string(),
  status: z.string(),
  waMessageId: z.string().nullable(),
  timestamp: z.string(),
});

function jsonBody(schema: z.ZodType) {
  return { content: { 'application/json': { schema } } };
}

registry.registerPath({
  method: 'post', path: '/api/auth/register', tags: ['auth'],
  summary: 'Create an organization and its first admin user',
  request: { body: jsonBody(registerSchema) },
  responses: { 201: { description: 'Token pair', ...jsonBody(tokenResponse) } },
});
registry.registerPath({
  method: 'post', path: '/api/auth/login', tags: ['auth'],
  summary: 'Log in with email + password',
  request: { body: jsonBody(loginSchema) },
  responses: { 200: { description: 'Token pair', ...jsonBody(tokenResponse) } },
});
registry.registerPath({
  method: 'post', path: '/api/auth/refresh', tags: ['auth'],
  summary: 'Exchange a refresh token for a new token pair',
  request: { body: jsonBody(refreshSchema) },
  responses: { 200: { description: 'Token pair', ...jsonBody(tokenResponse) } },
});
registry.registerPath({
  method: 'post', path: '/api/auth/logout', tags: ['auth'], security: [{ [bearerAuth.name]: [] }],
  summary: 'Revoke the current refresh token',
  responses: { 200: { description: 'OK', ...jsonBody(z.object({ success: z.boolean() })) } },
});
registry.registerPath({
  method: 'get', path: '/api/users/me', tags: ['users'], security: [{ [bearerAuth.name]: [] }],
  summary: 'Current authenticated user + organization',
  responses: {
    200: {
      description: 'User',
      ...jsonBody(z.object({
        id: z.string(), name: z.string(), email: z.string(), role: z.string(),
        organization: z.object({ id: z.string(), name: z.string(), plan: z.string() }).nullable(),
      })),
    },
  },
});
registry.registerPath({
  method: 'get', path: '/api/waba/status', tags: ['waba'], security: [{ [bearerAuth.name]: [] }],
  summary: 'WhatsApp number connection status',
  responses: { 200: { description: 'Status', ...jsonBody(wabaStatusResponse) } },
});
registry.registerPath({
  method: 'post', path: '/api/waba/connect', tags: ['waba'], security: [{ [bearerAuth.name]: [] }],
  summary: 'Connect a WhatsApp number (validates credentials against Meta)',
  request: { body: jsonBody(connectWabaSchema) },
  responses: { 201: { description: 'Status', ...jsonBody(wabaStatusResponse) } },
});
registry.registerPath({
  method: 'delete', path: '/api/waba/disconnect', tags: ['waba'], security: [{ [bearerAuth.name]: [] }],
  summary: 'Disconnect the WhatsApp number',
  responses: { 200: { description: 'Status', ...jsonBody(z.object({ connected: z.boolean() })) } },
});
registry.registerPath({
  method: 'post', path: '/api/messages/send', tags: ['messages'], security: [{ [bearerAuth.name]: [] }],
  summary: 'Send a WhatsApp message (24h window enforced for non-template types)',
  request: { body: jsonBody(sendMessageSchema) },
  responses: { 201: { description: 'Sent message', ...jsonBody(sendMessageResponse) } },
});

const generator = new OpenApiGeneratorV3(registry.definitions);
const document = generator.generateDocument({
  openapi: '3.0.3',
  info: { title: 'Delta Connect API', version: '0.2.0', description: 'WhatsApp Business CRM API' },
});

await Bun.write(new URL('../openapi.json', import.meta.url), JSON.stringify(document, null, 2));
console.log('✓ openapi.json written');
