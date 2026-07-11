import { Schema, model, Types } from 'mongoose';

export const CONVERSATION_STATUSES = ['OPEN', 'PENDING', 'CLOSED'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export interface ConversationDoc {
  orgId: Types.ObjectId;
  contactId: Types.ObjectId;
  assignedUserId: Types.ObjectId | null;
  status: ConversationStatus;
  labels: string[];
  lastMessageAt: Date | null;
  /** Timestamp of the customer's last inbound message — drives the 24h service window. */
  lastInboundAt: Date | null;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<ConversationDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    assignedUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: CONVERSATION_STATUSES, default: 'OPEN' },
    labels: { type: [String], default: [] },
    lastMessageAt: { type: Date, default: null },
    lastInboundAt: { type: Date, default: null },
    unreadCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

conversationSchema.index({ orgId: 1, status: 1 });
conversationSchema.index({ orgId: 1, contactId: 1 });

export const Conversation = model('Conversation', conversationSchema);
