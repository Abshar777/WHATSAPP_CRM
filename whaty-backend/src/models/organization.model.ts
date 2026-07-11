import { Schema, model } from 'mongoose';

export interface OrganizationDoc {
  name: string;
  plan: string;
  walletBalance: number;
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<OrganizationDoc>(
  {
    name: { type: String, required: true },
    plan: { type: String, default: 'free' },
    walletBalance: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Organization = model('Organization', organizationSchema);
