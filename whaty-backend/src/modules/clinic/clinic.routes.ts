import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createAppointmentSchema,
  createDoctorSchema,
  updateAppointmentSchema,
  updateDoctorSchema,
} from './clinic.schemas';
import * as clinic from './clinic.service';

export const clinicRoutes = Router();

clinicRoutes.use(requireAuth);

clinicRoutes.get('/clinic/overview', async (req, res) => {
  res.json(await clinic.clinicOverview(req.user!.orgId));
});

// Doctors
clinicRoutes.get('/clinic/doctors', async (req, res) => {
  res.json(await clinic.listDoctors(req.user!.orgId));
});
clinicRoutes.post('/clinic/doctors', requireRole('ADMIN', 'MANAGER'), validate(createDoctorSchema), async (req, res) => {
  res.status(201).json(await clinic.createDoctor(req.user!.orgId, req.body));
});
clinicRoutes.put('/clinic/doctors/:id', requireRole('ADMIN', 'MANAGER'), validate(updateDoctorSchema), async (req, res) => {
  res.json(await clinic.updateDoctor(req.user!.orgId, String(req.params.id), req.body));
});
clinicRoutes.delete('/clinic/doctors/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await clinic.deleteDoctor(req.user!.orgId, String(req.params.id)));
});

// Appointments
clinicRoutes.get('/clinic/appointments', async (req, res) => {
  res.json(await clinic.listAppointments(req.user!.orgId));
});
clinicRoutes.post('/clinic/appointments', validate(createAppointmentSchema), async (req, res) => {
  res.status(201).json(await clinic.createAppointment(req.user!.orgId, req.body));
});
clinicRoutes.patch('/clinic/appointments/:id', validate(updateAppointmentSchema), async (req, res) => {
  res.json(await clinic.updateAppointment(req.user!.orgId, String(req.params.id), req.body));
});
