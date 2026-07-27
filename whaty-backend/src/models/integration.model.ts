import { Schema, model, Types } from 'mongoose';

/** Supported third-party integrations + their metadata (drives the Integrations UI). */
export const INTEGRATION_TYPES = [
  'shopify',
  'hubspot',
  'zoho',
  'google_sheets',
  'google_auth',
  'webhook',
] as const;
export type IntegrationType = (typeof INTEGRATION_TYPES)[number];

export const INTEGRATION_CATALOG: Record<
  IntegrationType,
  { name: string; description: string; category: string }
> = {
  shopify: { name: 'Shopify', description: 'Sync orders & abandoned carts to WhatsApp.', category: 'E-commerce' },
  hubspot: { name: 'HubSpot', description: 'Two-way contact & deal sync.', category: 'CRM' },
  zoho: { name: 'Zoho CRM', description: 'Sync leads and contacts with Zoho.', category: 'CRM' },
  google_sheets: { name: 'Google Sheets', description: 'Export contacts & leads to a sheet.', category: 'Productivity' },
  google_auth: { name: 'Google Auth', description: 'OAuth for Google lead forms & Sheets access.', category: 'Auth' },
  webhook: { name: 'Outbound Webhook', description: 'POST events to your own endpoint.', category: 'Developer' },
};

export interface IntegrationDoc {
  orgId: Types.ObjectId;
  type: IntegrationType;
  /** Arbitrary connection config (api keys, store domain, webhook url, oauth client id…). */
  config: Record<string, unknown>;
  enabled: boolean;
  connectedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const integrationSchema = new Schema<IntegrationDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    type: { type: String, enum: INTEGRATION_TYPES, required: true },
    config: { type: Schema.Types.Mixed, default: {} },
    enabled: { type: Boolean, default: true },
    connectedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

// One connection per integration type per org.
integrationSchema.index({ orgId: 1, type: 1 }, { unique: true });

export const Integration = model('Integration', integrationSchema);
