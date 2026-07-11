import { Schema, model, Types } from 'mongoose';

export const TEMPLATE_CATEGORIES = ['UTILITY', 'MARKETING', 'AUTHENTICATION'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

// Local lifecycle: DRAFT (not submitted) → PENDING (submitted to Meta) → APPROVED / REJECTED.
export const TEMPLATE_STATUSES = ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED'] as const;
export type TemplateStatus = (typeof TEMPLATE_STATUSES)[number];

export interface TemplateDoc {
  orgId: Types.ObjectId;
  name: string;
  category: TemplateCategory;
  language: string;
  /** Body text with positional placeholders {{1}}, {{2}}, … */
  body: string;
  header: string | null;
  footer: string | null;
  /** How many {{n}} placeholders the body has — drives campaign variable mapping. */
  placeholderCount: number;
  status: TemplateStatus;
  metaTemplateId: string | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const templateSchema = new Schema<TemplateDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    category: { type: String, enum: TEMPLATE_CATEGORIES, default: 'MARKETING' },
    language: { type: String, default: 'en_US' },
    body: { type: String, required: true },
    header: { type: String, default: null },
    footer: { type: String, default: null },
    placeholderCount: { type: Number, default: 0 },
    status: { type: String, enum: TEMPLATE_STATUSES, default: 'DRAFT' },
    metaTemplateId: { type: String, default: null },
    rejectionReason: { type: String, default: null },
  },
  { timestamps: true },
);

// Meta requires template name unique per WABA; enforce per-org here.
templateSchema.index({ orgId: 1, name: 1, language: 1 }, { unique: true });

export const Template = model('Template', templateSchema);
