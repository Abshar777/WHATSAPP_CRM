import { Schema, model, Types } from 'mongoose';
import { decrypt } from '../lib/crypto';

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
  /** Meta Graph API access token. Encrypted at rest (AES-256-GCM); decrypted transparently on read. */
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
    // Stored encrypted; the getter decrypts transparently whenever code reads waba.accessToken.
    accessToken: { type: String, required: true, get: decrypt },
    status: { type: String, enum: WABA_STATUSES, default: 'CONNECTED' },
  },
  { timestamps: true },
);

export const WabaAccount = model('WabaAccount', wabaAccountSchema);
