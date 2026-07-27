import { Schema, model, Types } from 'mongoose';

export const AVAILABILITY = ['in_stock', 'out_of_stock'] as const;
export type Availability = (typeof AVAILABILITY)[number];

export interface ProductDoc {
  orgId: Types.ObjectId;
  /** Retailer SKU / id used in the WhatsApp product catalog. */
  retailerId: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  imageUrl: string | null;
  category: string | null;
  availability: Availability;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<ProductDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    retailerId: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'AED' },
    imageUrl: { type: String, default: null },
    category: { type: String, default: null },
    availability: { type: String, enum: AVAILABILITY, default: 'in_stock' },
  },
  { timestamps: true },
);

// SKU unique per org.
productSchema.index({ orgId: 1, retailerId: 1 }, { unique: true });

export const Product = model('Product', productSchema);
