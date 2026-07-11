import { Schema, model, Types } from 'mongoose';

export const BROADCAST_STATUSES = ['DRAFT', 'SCHEDULED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'] as const;
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number];

export interface BroadcastStats {
  total: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number; // opted-out recipients
}

export interface BroadcastDoc {
  orgId: Types.ObjectId;
  name: string;
  templateId: Types.ObjectId;
  phonebookId: Types.ObjectId | null; // null = whole org
  /**
   * Maps each template placeholder {{n}} to a source:
   * a contact attribute key ("attr:Var1"), "name", or a literal ("text:Hello").
   */
  variableMapping: string[];
  status: BroadcastStatus;
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  stats: BroadcastStats;
  createdAt: Date;
  updatedAt: Date;
}

const broadcastSchema = new Schema<BroadcastDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    templateId: { type: Schema.Types.ObjectId, ref: 'Template', required: true },
    phonebookId: { type: Schema.Types.ObjectId, ref: 'Phonebook', default: null },
    variableMapping: { type: [String], default: [] },
    status: { type: String, enum: BROADCAST_STATUSES, default: 'DRAFT' },
    scheduledAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    stats: {
      total: { type: Number, default: 0 },
      queued: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      delivered: { type: Number, default: 0 },
      read: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      skipped: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

export const Broadcast = model('Broadcast', broadcastSchema);
