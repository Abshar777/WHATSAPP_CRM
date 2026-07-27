import { Types } from 'mongoose';
import { HttpError } from '../../lib/errors';
import { Appointment, type AppointmentStatus } from '../../models/appointment.model';
import { Contact } from '../../models/contact.model';
import { Doctor } from '../../models/doctor.model';
import type { CreateAppointmentInput, CreateDoctorInput, updateDoctorSchema } from './clinic.schemas';
import type { z } from 'zod';

// ---- Doctors ----
function doctorView(d: InstanceType<typeof Doctor>) {
  return { id: d.id, name: d.name, specialty: d.specialty, active: d.active, createdAt: d.createdAt };
}

export async function listDoctors(orgId: string) {
  const docs = await Doctor.find({ orgId }).sort({ createdAt: 1 });
  return docs.map(doctorView);
}
export async function createDoctor(orgId: string, input: CreateDoctorInput) {
  const d = await Doctor.create({ orgId, ...input, specialty: input.specialty ?? null });
  return doctorView(d);
}
export async function updateDoctor(orgId: string, id: string, input: z.infer<typeof updateDoctorSchema>) {
  const d = await Doctor.findOne({ _id: id, orgId }).catch(() => null);
  if (!d) throw new HttpError(404, 'Doctor not found');
  if (input.name !== undefined) d.name = input.name;
  if (input.specialty !== undefined) d.specialty = input.specialty;
  if (input.active !== undefined) d.active = input.active;
  await d.save();
  return doctorView(d);
}
export async function deleteDoctor(orgId: string, id: string) {
  const d = await Doctor.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!d) throw new HttpError(404, 'Doctor not found');
  return { success: true };
}

// ---- Appointments ----
export async function listAppointments(orgId: string) {
  const appts = await Appointment.find({ orgId })
    .sort({ scheduledAt: 1 })
    .limit(200)
    .populate<{ contactId: { name: string | null; waPhone: string } }>('contactId', 'name waPhone')
    .populate<{ doctorId: { name: string } | null }>('doctorId', 'name');
  return appts.map((a) => {
    const c = a.contactId as unknown as { name: string | null; waPhone: string } | null;
    const doc = a.doctorId as unknown as { name: string } | null;
    return {
      id: a.id,
      contact: c ? { name: c.name, waPhone: c.waPhone } : null,
      doctor: doc ? { name: doc.name } : null,
      scheduledAt: a.scheduledAt,
      status: a.status,
      notes: a.notes,
    };
  });
}

export async function createAppointment(orgId: string, input: CreateAppointmentInput) {
  const contact = await Contact.findOne({ _id: input.contactId, orgId }).catch(() => null);
  if (!contact) throw new HttpError(404, 'Contact not found');
  if (input.doctorId) {
    const doc = await Doctor.findOne({ _id: input.doctorId, orgId }).catch(() => null);
    if (!doc) throw new HttpError(404, 'Doctor not found');
  }
  const appt = await Appointment.create({
    orgId,
    contactId: contact._id,
    doctorId: input.doctorId ?? null,
    scheduledAt: new Date(input.scheduledAt),
    notes: input.notes ?? null,
  });
  return { id: appt.id, scheduledAt: appt.scheduledAt, status: appt.status };
}

export async function updateAppointment(
  orgId: string,
  id: string,
  input: { doctorId?: string; scheduledAt?: string; status?: AppointmentStatus; notes?: string },
) {
  const appt = await Appointment.findOne({ _id: id, orgId }).catch(() => null);
  if (!appt) throw new HttpError(404, 'Appointment not found');
  if (input.doctorId !== undefined) appt.doctorId = new Types.ObjectId(input.doctorId);
  if (input.scheduledAt !== undefined) appt.scheduledAt = new Date(input.scheduledAt);
  if (input.status !== undefined) appt.status = input.status;
  if (input.notes !== undefined) appt.notes = input.notes;
  await appt.save();
  return { id: appt.id, scheduledAt: appt.scheduledAt, status: appt.status };
}

export async function clinicOverview(orgId: string) {
  const org = new Types.ObjectId(orgId);
  const now = new Date();
  const [doctors, totalAppointments, upcoming, byStatus] = await Promise.all([
    Doctor.countDocuments({ orgId: org }),
    Appointment.countDocuments({ orgId: org }),
    Appointment.countDocuments({ orgId: org, scheduledAt: { $gte: now }, status: { $in: ['scheduled', 'confirmed'] } }),
    Appointment.aggregate<{ _id: string; n: number }>([
      { $match: { orgId: org } },
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]),
  ]);
  return { doctors, totalAppointments, upcoming, byStatus };
}
