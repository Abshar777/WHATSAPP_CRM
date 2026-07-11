import { Schema, model, Types } from 'mongoose';

export const FLOW_SESSION_STATUSES = ['ACTIVE', 'COMPLETED', 'HANDOFF'] as const;
export type FlowSessionStatus = (typeof FLOW_SESSION_STATUSES)[number];

/** Per-conversation runtime state for a running chatbot flow. */
export interface FlowSessionDoc {
  orgId: Types.ObjectId;
  conversationId: Types.ObjectId;
  contactId: Types.ObjectId;
  chatbotId: Types.ObjectId;
  currentNodeId: string | null;
  status: FlowSessionStatus;
  /** Answers captured at question nodes, keyed by node id. */
  context: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const flowSessionSchema = new Schema<FlowSessionDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    chatbotId: { type: Schema.Types.ObjectId, ref: 'Chatbot', required: true },
    currentNodeId: { type: String, default: null },
    status: { type: String, enum: FLOW_SESSION_STATUSES, default: 'ACTIVE' },
    context: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

export const FlowSession = model('FlowSession', flowSessionSchema);
