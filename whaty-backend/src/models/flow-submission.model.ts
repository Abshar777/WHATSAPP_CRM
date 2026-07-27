import { Schema, model, Types } from 'mongoose';

export interface FlowSubmissionDoc {
  orgId: Types.ObjectId;
  flowId: Types.ObjectId;
  contactId: Types.ObjectId | null;
  /** Submitted form field values keyed by screen field name. */
  data: Record<string, unknown>;
  createdAt: Date;
}

const flowSubmissionSchema = new Schema<FlowSubmissionDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    flowId: { type: Schema.Types.ObjectId, ref: 'WhatsappFlow', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', default: null },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const FlowSubmission = model('FlowSubmission', flowSubmissionSchema);
