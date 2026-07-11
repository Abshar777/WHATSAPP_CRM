import { Schema, model, Types } from 'mongoose';

/** Raw webhook payloads kept for audit/replay. One document per change entry. */
export interface WebhookEventDoc {
  orgId: Types.ObjectId | null;
  phoneNumberId: string | null;
  payload: Record<string, unknown>;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const webhookEventSchema = new Schema<WebhookEventDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    phoneNumberId: { type: String, default: null },
    payload: { type: Schema.Types.Mixed, required: true },
    error: { type: String, default: null },
  },
  { timestamps: true },
);

export const WebhookEvent = model('WebhookEvent', webhookEventSchema);
