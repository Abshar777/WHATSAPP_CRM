import { Schema, model, Types } from 'mongoose';

export const ORDER_STATUS = ['pending', 'confirmed', 'shipped', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];

export interface OrderItem {
  retailerId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface OrderDoc {
  orgId: Types.ObjectId;
  contactId: Types.ObjectId;
  items: OrderItem[];
  total: number;
  currency: string;
  status: OrderStatus;
  /** 'whatsapp' when created from an inbound catalog order, else 'manual'. */
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<OrderDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    items: [
      {
        _id: false,
        retailerId: String,
        name: String,
        quantity: { type: Number, default: 1 },
        price: { type: Number, default: 0 },
      },
    ],
    total: { type: Number, default: 0 },
    currency: { type: String, default: 'AED' },
    status: { type: String, enum: ORDER_STATUS, default: 'pending' },
    source: { type: String, default: 'manual' },
  },
  { timestamps: true },
);

orderSchema.index({ orgId: 1, createdAt: -1 });

export const Order = model('Order', orderSchema);
