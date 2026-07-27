import { z } from 'zod';
import { APPOINTMENT_STATUS } from '../../models/appointment.model';

export const createDoctorSchema = z.object({
  name: z.string().min(2).max(120),
  specialty: z.string().max(120).optional(),
  active: z.boolean().default(true),
});
export const updateDoctorSchema = createDoctorSchema.partial();

export const createAppointmentSchema = z.object({
  contactId: z.string().min(1),
  doctorId: z.string().optional(),
  scheduledAt: z.string().datetime({ message: 'scheduledAt must be an ISO datetime' }),
  notes: z.string().max(1000).optional(),
});
export const updateAppointmentSchema = z.object({
  doctorId: z.string().optional(),
  scheduledAt: z.string().datetime().optional(),
  status: z.enum(APPOINTMENT_STATUS).optional(),
  notes: z.string().max(1000).optional(),
});

export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
