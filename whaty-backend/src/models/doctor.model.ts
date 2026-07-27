import { Schema, model, Types } from 'mongoose';

export interface DoctorDoc {
  orgId: Types.ObjectId;
  name: string;
  specialty: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const doctorSchema = new Schema<DoctorDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    specialty: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Doctor = model('Doctor', doctorSchema);
