import { Schema, model, Types } from 'mongoose';

export interface ApiKeyDoc {
  orgId: Types.ObjectId;
  name: string;
  /** First chars of the key, shown in the UI to identify it (never the secret). */
  prefix: string;
  /** sha256 of the full key. The plaintext key is shown once at creation and never stored. */
  keyHash: string;
  lastUsedAt: Date | null;
  revoked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const apiKeySchema = new Schema<ApiKeyDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    prefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true },
    lastUsedAt: { type: Date, default: null },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const ApiKey = model('ApiKey', apiKeySchema);
