import { Schema, model } from 'mongoose';

/**
 * Records a Facebook "data deletion request" (App Review requirement).
 * `code` is the confirmation code returned to Meta and looked up on the public
 * status page so a user can confirm their data was removed.
 */
export interface DeletionRequestDoc {
  code: string;
  fbUserId: string | null;
  status: 'received' | 'completed';
  createdAt: Date;
  completedAt: Date | null;
}

const deletionRequestSchema = new Schema<DeletionRequestDoc>(
  {
    code: { type: String, required: true, unique: true, index: true },
    fbUserId: { type: String, default: null },
    status: { type: String, enum: ['received', 'completed'], default: 'received' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const DeletionRequest = model('DeletionRequest', deletionRequestSchema);
