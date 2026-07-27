import { HttpError } from '../../lib/errors';
import {
  INTEGRATION_CATALOG,
  INTEGRATION_TYPES,
  Integration,
  type IntegrationType,
} from '../../models/integration.model';
import type { ConnectIntegrationInput, UpdateIntegrationInput } from './integrations.schemas';

/** Redact obviously-secret config values before returning to the client. */
function safeConfig(config: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(config ?? {})) {
    out[k] = /secret|token|key|password/i.test(k) && typeof v === 'string' && v ? '••••••' : v;
  }
  return out;
}

/** Catalog of every integration merged with the org's connection state. */
export async function listIntegrations(orgId: string) {
  const connected = await Integration.find({ orgId });
  const byType = new Map(connected.map((i) => [i.type, i]));

  return INTEGRATION_TYPES.map((type: IntegrationType) => {
    const meta = INTEGRATION_CATALOG[type];
    const doc = byType.get(type);
    return {
      type,
      name: meta.name,
      description: meta.description,
      category: meta.category,
      connected: Boolean(doc),
      enabled: doc?.enabled ?? false,
      config: doc ? safeConfig(doc.config) : {},
      connectedAt: doc?.connectedAt ?? null,
    };
  });
}

export async function connectIntegration(orgId: string, input: ConnectIntegrationInput) {
  const doc = await Integration.findOneAndUpdate(
    { orgId, type: input.type },
    { $set: { config: input.config, enabled: true }, $setOnInsert: { connectedAt: new Date() } },
    { upsert: true, new: true },
  );
  return { type: doc.type, connected: true, enabled: doc.enabled, config: safeConfig(doc.config) };
}

export async function updateIntegration(orgId: string, type: string, input: UpdateIntegrationInput) {
  const doc = await Integration.findOne({ orgId, type }).catch(() => null);
  if (!doc) throw new HttpError(404, 'Integration not connected');
  if (input.config !== undefined) doc.set('config', input.config);
  if (input.enabled !== undefined) doc.enabled = input.enabled;
  await doc.save();
  return { type: doc.type, connected: true, enabled: doc.enabled, config: safeConfig(doc.config) };
}

export async function disconnectIntegration(orgId: string, type: string) {
  const doc = await Integration.findOneAndDelete({ orgId, type }).catch(() => null);
  if (!doc) throw new HttpError(404, 'Integration not connected');
  return { success: true };
}
