'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Doctor {
  id: string;
  name: string;
  specialty: string | null;
  active: boolean;
}
interface Appointment {
  id: string;
  contact: { name: string | null; waPhone: string } | null;
  doctor: { name: string } | null;
  scheduledAt: string;
  status: string;
  notes: string | null;
}
interface Overview {
  doctors: number;
  totalAppointments: number;
  upcoming: number;
  byStatus: { _id: string; n: number }[];
}

const STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'];

export default function ClinicPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [tab, setTab] = useState<'appointments' | 'doctors'>('appointments');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [docName, setDocName] = useState('');
  const [docSpec, setDocSpec] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, d, a] = await Promise.all([
        api<Overview>('/clinic/overview'),
        api<Doctor[]>('/clinic/doctors'),
        api<Appointment[]>('/clinic/appointments'),
      ]);
      setOverview(o);
      setDoctors(d);
      setAppts(a);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function addDoctor() {
    if (docName.trim().length < 2) return;
    try {
      await api('/clinic/doctors', { method: 'POST', body: JSON.stringify({ name: docName, specialty: docSpec || undefined }) });
      setDocName('');
      setDocSpec('');
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    }
  }
  async function setStatus(id: string, status: string) {
    await api(`/clinic/appointments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(() => {});
    load();
  }
  async function delDoctor(id: string) {
    if (!confirm('Remove this doctor?')) return;
    await api(`/clinic/doctors/${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Clinic CRM</h1>
        <p className="text-sm text-gray-500">Manage doctors and patient appointments from WhatsApp.</p>
      </div>
      {msg && <p className="text-sm text-red-600">{msg}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Doctors', overview?.doctors ?? '—'],
          ['Appointments', overview?.totalAppointments ?? '—'],
          ['Upcoming', overview?.upcoming ?? '—'],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="text-sm text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {(['appointments', 'doctors'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium capitalize ${tab === t ? 'border-b-2 border-brand text-brand-dark' : 'text-gray-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'appointments' ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          {appts.length === 0 ? (
            <p className="text-sm text-gray-400">No appointments yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase text-gray-400"><th className="pb-2">Patient</th><th className="pb-2">Doctor</th><th className="pb-2">When</th><th className="pb-2">Status</th></tr></thead>
              <tbody>
                {appts.map((a) => (
                  <tr key={a.id} className="border-t border-gray-100">
                    <td className="py-2 text-gray-800">{a.contact?.name ?? a.contact?.waPhone ?? '—'}</td>
                    <td className="py-2 text-gray-600">{a.doctor?.name ?? '—'}</td>
                    <td className="py-2 text-gray-600">{new Date(a.scheduledAt).toLocaleString()}</td>
                    <td className="py-2">
                      <select value={a.status} onChange={(e) => setStatus(a.id, e.target.value)} className="rounded border border-gray-300 px-2 py-1 text-xs">
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex gap-2">
              <input value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Doctor name" className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              <input value={docSpec} onChange={(e) => setDocSpec(e.target.value)} placeholder="Specialty" className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              <button onClick={addDoctor} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">+ Add doctor</button>
            </div>
          )}
          {doctors.length === 0 ? (
            <p className="text-sm text-gray-400">No doctors yet.</p>
          ) : (
            <div className="rounded-xl border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-gray-400"><th className="p-3">Name</th><th className="p-3">Specialty</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead>
                <tbody>
                  {doctors.map((d) => (
                    <tr key={d.id} className="border-t border-gray-100">
                      <td className="p-3 font-medium text-gray-800">{d.name}</td>
                      <td className="p-3 text-gray-600">{d.specialty ?? '—'}</td>
                      <td className="p-3">{d.active ? <span className="text-green-700">Active</span> : <span className="text-gray-400">Inactive</span>}</td>
                      <td className="p-3 text-right">{canEdit && <button onClick={() => delDoctor(d.id)} className="text-xs text-red-600 hover:underline">Remove</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
