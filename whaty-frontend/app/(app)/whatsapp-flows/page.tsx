'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Flow {
  id: string;
  name: string;
  status: 'DRAFT' | 'PUBLISHED' | 'DEPRECATED';
  submissions: number;
  createdAt: string;
}
interface Submission {
  id: string;
  flowId: string;
  data: Record<string, unknown>;
  createdAt: string;
}

export default function WhatsappFlowsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [tab, setTab] = useState<'flows' | 'submissions'>('flows');
  const [flows, setFlows] = useState<Flow[]>([]);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [f, s] = await Promise.all([api<Flow[]>('/flows'), api<Submission[]>('/flow-submissions')]);
      setFlows(f);
      setSubs(s);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function createFlow() {
    if (name.trim().length < 2) return;
    // Minimal single-screen flow JSON as a starting point.
    const flowJson = {
      version: '5.0',
      screens: [{ id: 'WELCOME', title: name, terminal: true, layout: { type: 'SingleColumnLayout', children: [] } }],
    };
    try {
      await api('/flows', { method: 'POST', body: JSON.stringify({ name, flowJson }) });
      setName('');
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    }
  }
  async function setStatus(id: string, status: string) {
    await api(`/flows/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }).catch(() => {});
    load();
  }
  async function del(id: string) {
    if (!confirm('Delete this flow and its submissions?')) return;
    await api(`/flows/${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">WhatsApp Flows</h1>
        <p className="text-sm text-gray-500">Build interactive form flows and collect structured responses.</p>
      </div>
      {msg && <p className="text-sm text-red-600">{msg}</p>}

      <div className="flex gap-2 border-b border-gray-200">
        {(['flows', 'submissions'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium capitalize ${tab === t ? 'border-b-2 border-brand text-brand-dark' : 'text-gray-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'flows' ? (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Flow name (e.g. Appointment booking)" className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              <button onClick={createFlow} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">+ Create flow</button>
            </div>
          )}
          {flows.length === 0 ? (
            <p className="text-sm text-gray-400">No flows yet.</p>
          ) : (
            <div className="rounded-xl border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-gray-400"><th className="p-3">Name</th><th className="p-3">Status</th><th className="p-3">Submissions</th><th className="p-3"></th></tr></thead>
                <tbody>
                  {flows.map((f) => (
                    <tr key={f.id} className="border-t border-gray-100">
                      <td className="p-3 font-medium text-gray-800">{f.name}</td>
                      <td className="p-3">
                        <select value={f.status} disabled={!canEdit} onChange={(e) => setStatus(f.id, e.target.value)} className="rounded border border-gray-300 px-2 py-1 text-xs">
                          {['DRAFT', 'PUBLISHED', 'DEPRECATED'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="p-3 text-gray-600">{f.submissions}</td>
                      <td className="p-3 text-right">{canEdit && <button onClick={() => del(f.id)} className="text-xs text-red-600 hover:underline">Delete</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          {subs.length === 0 ? (
            <p className="text-sm text-gray-400">No submissions yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {subs.map((s) => (
                <li key={s.id} className="py-3">
                  <div className="text-xs text-gray-400">{new Date(s.createdAt).toLocaleString()}</div>
                  <code className="mt-1 block break-all rounded bg-gray-50 p-2 text-xs text-gray-700">{JSON.stringify(s.data)}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
