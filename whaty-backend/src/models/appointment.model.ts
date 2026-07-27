import { Schema, model, Types } from 'mongoose';

export const APPOINTMENT_STATUS = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUS)[number];

export interface AppointmentDoc {
  orgId: Types.ObjectId;
  contactId: Types.ObjectId;
  doctorId: Types.ObjectId | null;
  scheduledAt: Date;
  status: AppointmentStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<AppointmentDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', default: null },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: APPOINTMENT_STATUS, default: 'scheduled' },
    notes: { type: String, default: null },
  },
  { timestamps: true },
);

appointmentSchema.index({ orgId: 1, scheduledAt: 1 });

export const Appointment = model('Appointment', appointmentSchema);
