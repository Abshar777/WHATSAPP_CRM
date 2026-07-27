import { Schema, model, Types } from 'mongoose';

export const FLOW_STATUS = ['DRAFT', 'PUBLISHED', 'DEPRECATED'] as const;
export type FlowStatus = (typeof FLOW_STATUS)[number];

export interface WhatsappFlowDoc {
  orgId: Types.ObjectId;
  name: string;
  /** Meta WhatsApp Flow JSON (screens/components). Stored as-is. */
  flowJson: Record<string, unknown>;
  status: FlowStatus;
  /** Meta-side flow id once published (null until then). */
  metaFlowId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const whatsappFlowSchema = new Schema<WhatsappFlowDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    flowJson: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: FLOW_STATUS, default: 'DRAFT' },
    metaFlowId: { type: String, default: null },
  },
  { timestamps: true },
);

export const WhatsappFlow = model('WhatsappFlow', whatsappFlowSchema);
