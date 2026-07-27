'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getSocket } from '@/lib/socket';

interface Agent {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'AGENT';
  active: boolean;
  online: boolean;
  chatsHandled: number;
  openChats: number;
}
interface Routing {
  enabled: boolean;
  strategy: 'round_robin' | 'least_busy';
  agentIds: string[];
}

const ROLE_STYLE: Record<string, string> = {
  ADMIN: 'bg-purple-100 text-purple-700',
  MANAGER: 'bg-blue-100 text-blue-700',
  AGENT: 'bg-gray-100 text-gray-600',
};

export default function AgentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [agents, setAgents] = useState<Agent[]>([]);
  const [routing, setRouting] = useState<Routing | null>(null);
  const [msg, setMsg] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'AGENT' });

  const load = useCallback(async () => {
    const [a, r] = await Promise.all([api<Agent[]>('/agents'), api<Routing>('/routing')]);
    setAgents(a);
    setRouting(r);
  }, []);

  useEffect(() => {
    load().catch((e) => setMsg(e.message));
    const socket = getSocket();
    const onPresence = (p: { online: string[] }) => {
      const set = new Set(p.online);
      setAgents((prev) => prev.map((a) => ({ ...a, online: set.has(a.id) })));
    };
    socket.on('presence:update', onPresence);
    return () => {
      socket.off('presence:update', onPresence);
    };
  }, [load]);

  async function addAgent(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/agents', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', email: '', password: '', role: 'AGENT' });
      setShowAdd(false);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function patchAgent(id: string, body: Record<string, unknown>) {
    setMsg('');
    try {
      await api(`/agents/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function removeAgent(id: string) {
    if (!confirm('Remove this agent? Their chats will be unassigned.')) return;
    try {
      await api(`/agents/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function saveRouting(patch: Partial<Routing>) {
    if (!routing) return;
    const next = { ...routing, ...patch };
    setRouting(next);
    try {
      await api('/routing', { method: 'PUT', body: JSON.stringify(patch) });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Agents &amp; Routing</h1>
          <p className="text-sm text-gray-500">Manage your team and how incoming chats are assigned.</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
          >
            {showAdd ? 'Cancel' : '+ Add agent'}
          </button>
        )}
      </div>

      {msg && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</p>}

      {showAdd && isAdmin && (
        <form onSubmit={addAgent} className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-4">
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <input required type="password" placeholder="Password (min 8)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <div className="flex gap-2">
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="flex-1 rounded-lg border border-gray-300 px-2 py-2 text-sm">
              <option value="AGENT">Agent</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Add</button>
          </div>
        </form>
      )}

      {/* Routing config */}
      {routing && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">Auto-assignment</h2>
              <p className="text-sm text-gray-500">Automatically assign new conversations to an available agent.</p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={routing.enabled} onChange={(e) => saveRouting({ enabled: e.target.checked })} className="peer sr-only" />
              <span className="h-6 w-11 rounded-full bg-gray-200 p-0.5 transition peer-checked:bg-brand">
                <span className={`block h-5 w-5 rounded-full bg-white transition ${routing.enabled ? 'translate-x-5' : ''}`} />
              </span>
            </label>
          </div>
          {routing.enabled && (
            <div className="mt-4 flex items-center gap-3">
              <span className="text-sm text-gray-600">Strategy:</span>
              <select value={routing.strategy} onChange={(e) => saveRouting({ strategy: e.target.value as Routing['strategy'] })} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
                <option value="round_robin">Round robin</option>
                <option value="least_busy">Least busy</option>
              </select>
              <span className="text-xs text-gray-400">Pool: all active agents</span>
            </div>
          )}
        </div>
      )}

      {/* Agents table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Chats handled</th>
              <th className="px-4 py-3">Open</th>
              {isAdmin && <th className="px-4 py-3">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {agents.map((a) => (
              <tr key={a.id} className={a.active ? '' : 'opacity-50'}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${a.online ? 'bg-green-500' : 'bg-gray-300'}`} title={a.online ? 'Online' : 'Offline'} />
                    <div>
                      <div className="font-medium text-gray-800">{a.name}</div>
                      <div className="text-xs text-gray-400">{a.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {isAdmin && a.id !== user?.id ? (
                    <select value={a.role} onChange={(e) => patchAgent(a.id, { role: e.target.value })} className="rounded border border-gray-200 px-2 py-1 text-xs">
                      <option value="AGENT">Agent</option>
                      <option value="MANAGER">Manager</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  ) : (
                    <span className={`rounded px-2 py-0.5 text-xs ${ROLE_STYLE[a.role]}`}>{a.role}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={a.active ? 'text-green-600' : 'text-gray-400'}>{a.active ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="px-4 py-3 text-gray-700">{a.chatsHandled}</td>
                <td className="px-4 py-3 text-gray-700">{a.openChats}</td>
                {isAdmin && (
                  <td className="px-4 py-3">
                    {a.id !== user?.id && (
                      <div className="flex gap-2">
                        <button onClick={() => patchAgent(a.id, { active: !a.active })} className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50">
                          {a.active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button onClick={() => removeAgent(a.id)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-500 hover:bg-red-50">Remove</button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
