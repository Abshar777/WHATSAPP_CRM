import { Schema, model, Types } from 'mongoose';

export const TRIGGER_TYPES = ['contact_created', 'conversation_created', 'inbound_keyword'] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

export const ACTION_TYPES = [
  'add_tag',
  'set_stage',
  'add_to_phonebook',
  'assign_agent',
  'send_template',
  'webhook',
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export interface AutomationAction {
  type: ActionType;
  /** add_tag */ tag?: string;
  /** set_stage */ stage?: string;
  /** add_to_phonebook */ phonebookId?: string;
  /** assign_agent: a userId, or 'auto' to use the routing config */ assignTo?: string;
  /** send_template */ templateName?: string;
  templateLang?: string;
  /** webhook */ url?: string;
}

export interface AutomationDoc {
  orgId: Types.ObjectId;
  name: string;
  enabled: boolean;
  trigger: {
    type: TriggerType;
    /** inbound_keyword: keywords to match (case-insensitive) */
    keywords: string[];
    /** 'any' matches on any keyword; 'all' requires all */
    matchType: 'any' | 'all';
  };
  actions: AutomationAction[];
  runCount: number;
  lastRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const actionSchema = new Schema<AutomationAction>(
  {
    type: { type: String, enum: ACTION_TYPES, required: true },
    tag: String,
    stage: String,
    phonebookId: String,
    assignTo: String,
    templateName: String,
    templateLang: String,
    url: String,
  },
  { _id: false },
);

const automationSchema = new Schema<AutomationDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    trigger: {
      type: { type: String, enum: TRIGGER_TYPES, required: true },
      keywords: { type: [String], default: [] },
      matchType: { type: String, enum: ['any', 'all'], default: 'any' },
    },
    actions: { type: [actionSchema], default: [] },
    runCount: { type: Number, default: 0 },
    lastRunAt: { type: Date, default: null },
  },
  { timestamps: true },
);

automationSchema.index({ orgId: 1, 'trigger.type': 1, enabled: 1 });

export const Automation = model('Automation', automationSchema);
