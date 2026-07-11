import { Schema, model, Types } from 'mongoose';

export interface ContactDoc {
  orgId: Types.ObjectId;
  /** WhatsApp phone in E.164 digits without '+', as Meta reports it (wa_id). */
  waPhone: string;
  name: string | null;
  category: string | null;
  /** Custom variables (Var1, Var2, …) used in template/campaign personalization. */
  attributes: Record<string, unknown>;
  tags: string[];
  stage: string | null;
  optIn: boolean;
  phonebookIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const contactSchema = new Schema<ContactDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    waPhone: { type: String, required: true },
    name: { type: String, default: null },
    category: { type: String, default: null },
    attributes: { type: Schema.Types.Mixed, default: {} },
    tags: { type: [String], default: [] },
    stage: { type: String, default: null },
    optIn: { type: Boolean, default: true },
    phonebookIds: { type: [Schema.Types.ObjectId], ref: 'Phonebook', default: [] },
  },
  { timestamps: true },
);

// One contact per phone per org.
contactSchema.index({ orgId: 1, waPhone: 1 }, { unique: true });
contactSchema.index({ orgId: 1, phonebookIds: 1 });

export const Contact = model('Contact', contactSchema);
