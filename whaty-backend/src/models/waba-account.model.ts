import { Schema, model, Types } from 'mongoose';

export const WABA_STATUSES = ['CONNECTED', 'DISCONNECTED'] as const;
export type WabaStatus = (typeof WABA_STATUSES)[number];

/** A connected WhatsApp Business Account number (one per org for now). */
export interface WabaAccountDoc {
  orgId: Types.ObjectId;
  wabaId: string | null;
  phoneNumberId: string;
  displayPhoneNumber: string | null;
  verifiedName: string | null;
  qualityRating: string | null;
  /** Meta Graph API access token. TODO: encrypt at rest before production. */
  accessToken: string;
  status: WabaStatus;
  createdAt: Date;
  updatedAt: Date;
}

const wabaAccountSchema = new Schema<WabaAccountDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    wabaId: { type: String, default: null },
    phoneNumberId: { type: String, required: true, unique: true },
    displayPhoneNumber: { type: String, default: null },
    verifiedName: { type: String, default: null },
    qualityRating: { type: String, default: null },
    accessToken: { type: String, required: true },
    status: { type: String, enum: WABA_STATUSES, default: 'CONNECTED' },
  },
  { timestamps: true },
);

export const WabaAccount = model('WabaAccount', wabaAccountSchema);
