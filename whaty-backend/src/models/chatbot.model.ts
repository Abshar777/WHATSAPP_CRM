import { Schema, model, Types } from 'mongoose';

export const NODE_TYPES = ['trigger', 'message', 'question', 'ai', 'handoff', 'end'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

/** One node in the visual flow. `data` shape depends on `type`. */
export interface FlowNode {
  id: string;
  type: NodeType;
  /** Canvas position (for the React Flow editor). */
  position: { x: number; y: number };
  data: {
    text?: string; // message / question prompt
    // question branching: on inbound reply, first option whose keyword matches wins → its `next`.
    options?: { label: string; keyword: string; next: string | null }[];
    systemPrompt?: string; // ai node override
    next?: string | null; // default next node (message/ai/trigger)
  };
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
}

export interface ChatbotDoc {
  orgId: Types.ObjectId;
  name: string;
  enabled: boolean;
  /** Keywords that start the flow (case-insensitive). Empty + matchAll=true → any inbound. */
  triggerKeywords: string[];
  matchAll: boolean;
  nodes: FlowNode[];
  edges: FlowEdge[];
  aiConfig: {
    enabled: boolean;
    systemPrompt: string;
    knowledge: string;
  };
  awayMessage: string | null;
  workingHours: {
    enabled: boolean;
    timezone: string;
    days: number[]; // 0=Sun … 6=Sat
    start: string; // "09:00"
    end: string; // "17:00"
  };
  createdAt: Date;
  updatedAt: Date;
}

const chatbotSchema = new Schema<ChatbotDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    triggerKeywords: { type: [String], default: [] },
    matchAll: { type: Boolean, default: false },
    nodes: { type: Schema.Types.Mixed, default: [] },
    edges: { type: Schema.Types.Mixed, default: [] },
    aiConfig: {
      enabled: { type: Boolean, default: false },
      systemPrompt: { type: String, default: 'You are a helpful WhatsApp support agent. Keep replies short and friendly.' },
      knowledge: { type: String, default: '' },
    },
    awayMessage: { type: String, default: null },
    workingHours: {
      enabled: { type: Boolean, default: false },
      timezone: { type: String, default: 'UTC' },
      days: { type: [Number], default: [1, 2, 3, 4, 5] },
      start: { type: String, default: '09:00' },
      end: { type: String, default: '17:00' },
    },
  },
  { timestamps: true },
);

export const Chatbot = model('Chatbot', chatbotSchema);
