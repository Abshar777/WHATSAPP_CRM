import { Schema, model, Types } from 'mongoose';

export const MESSAGE_DIRECTIONS = ['INBOUND', 'OUTBOUND'] as const;
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];

export const MESSAGE_STATUSES = ['QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const MESSAGE_TYPES = ['TEXT', 'IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'TEMPLATE'] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export interface MessageDoc {
  orgId: Types.ObjectId;
  conversationId: Types.ObjectId;
  contactId: Types.ObjectId;
  direction: MessageDirection;
  type: MessageType;
  body: string | null;
  /** Media link, or the Meta media id for inbound attachments (download comes later). */
  mediaUrl: string | null;
  /** Meta message id (wamid.*) — used to match delivery/read status callbacks. */
  waMessageId: string | null;
  status: MessageStatus;
  errorMessage: string | null;
  /** Set when this message was sent as part of a campaign broadcast. */
  broadcastId: Types.ObjectId | null;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<MessageDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    direction: { type: String, enum: MESSAGE_DIRECTIONS, required: true },
    type: { type: String, enum: MESSAGE_TYPES, default: 'TEXT' },
    body: { type: String, default: null },
    mediaUrl: { type: String, default: null },
    waMessageId: { type: String, default: null },
    status: { type: String, enum: MESSAGE_STATUSES, default: 'QUEUED' },
    errorMessage: { type: String, default: null },
    broadcastId: { type: Schema.Types.ObjectId, ref: 'Broadcast', default: null, index: true },
    timestamp: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

// Unique per Meta message id. Partial (not sparse!): sparse indexes still index
// explicit nulls, so two rows with waMessageId:null would collide.
messageSchema.index(
  { waMessageId: 1 },
  { unique: true, partialFilterExpression: { waMessageId: { $type: 'string' } } },
);

export const Message = model('Message', messageSchema);
