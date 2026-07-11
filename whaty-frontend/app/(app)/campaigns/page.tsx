'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getSocket } from '@/lib/socket';

interface Template { id: string; name: string; status: string; placeholderCount: number; }
interface Phonebook { id: string; name: string; count: number; }
interface Stats { total: number; queued: number; sent: number; delivered: number; read: number; failed: number; skipped: number; }
interface Broadcast {
  id: string;
  name: string;
  templateId: string;
  phonebookId: string | null;
  status: string;
  stats: Stats;
  createdAt: string;
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  RUNNING: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-600',
  SCHEDULED: 'bg-amber-100 text-amber-700',
};

function StatBar({ stats }: { stats: Stats }) {
  const cells: [string, number, string][] = [
    ['Sent', stats.sent, 'bg-brand'],
    ['Delivered', stats.delivered, 'bg-blue-400'],
    ['Read', stats.read, 'bg-sky-500'],
    ['Failed', stats.failed, 'bg-red-400'],
    ['Skipped', stats.skipped, 'bg-gray-300'],
  ];
  return (
    <div className="mt-2 grid grid-cols-5 gap-2 text-center text-xs">
      {cells.map(([label, val, color]) => (
        <div key={label}>
          <div className={`mx-auto mb-1 h-1.5 w-full rounded ${color}`} style={{ opacity: val ? 1 : 0.25 }} />
          <div className="font-semibold text-gray-800">{val}</div>
          <div className="text-gray-400">{label}</div>
        </div>
      ))}
    </div>
  );
}

export default function CampaignsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'send' | 'dashboard'>('dashboard');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [phonebooks, setPhonebooks] = useState<Phonebook[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);

  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [phonebookId, setPhonebookId] = useState('');
  const [mapping, setMapping] = useState<string[]>([]);
  const [estimate, setEstimate] = useState<{ total: number; sendable: number; optedOut: number } | null>(null);
  const [msg, setMsg] = useState('');

  const selectedTemplate = templates.find((t) => t.id === templateId);

  const loadAll = useCallback(async () => {
    const [tpls, pbs, bcs] = await Promise.all([
      api<Template[]>('/templates'),
      api<{ phonebooks: Phonebook[] }>('/phonebooks'),
      api<Broadcast[]>('/broadcasts'),
    ]);
    setTemplates(tpls);
    setPhonebooks(pbs.phonebooks);
    setBroadcasts(bcs);
  }, []);
  useEffect(() => { loadAll(); }, [loadAll]);

  // Live campaign progress.
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const onProgress = (p: { id: string; status: string; stats: Stats }) => {
      setBroadcasts((bs) => bs.map((b) => (b.id === p.id ? { ...b, status: p.status, stats: p.stats } : b)));
    };
    socket.on('broadcast:progress', onProgress);
    return () => { socket.off('broadcast:progress', onProgress); };
  }, [user]);

  // Adjust mapping array to the template's placeholder count.
  useEffect(() => {
    const n = selectedTemplate?.placeholderCount ?? 0;
    setMapping((m) => Array.from({ length: n }, (_, i) => m[i] ?? 'name'));
  }, [selectedTemplate]);

  // Recipient estimate when the segment changes.
  useEffect(() => {
    const qs = phonebookId ? `?phonebookId=${phonebookId}` : '';
    api<{ total: number; sendable: number; optedOut: number }>(`/broadcasts/estimate${qs}`).then(setEstimate).catch(() => setEstimate(null));
  }, [phonebookId]);

  async function createAndLaunch(e: FormEvent, launch: boolean) {
    e.preventDefault();
    setMsg('');
    try {
      const bc = await api<Broadcast>('/broadcasts', {
        method: 'POST',
        body: JSON.stringify({
          name,
          templateId,
          phonebookId: phonebookId || null,
          variableMapping: mapping,
        }),
      });
      if (launch) await api(`/broadcasts/${bc.id}/launch`, { method: 'POST' });
      setName(''); setTemplateId(''); setPhonebookId(''); setMapping([]);
      setTab('dashboard');
      loadAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold text-gray-900">Campaigns</h1>
        <div className="ml-4 flex gap-1 text-sm">
          <button onClick={() => setTab('dashboard')} className={`rounded px-3 py-1 ${tab === 'dashboard' ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}>Dashboard</button>
          <button onClick={() => setTab('send')} className={`rounded px-3 py-1 ${tab === 'send' ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}>Send Campaign</button>
        </div>
      </div>

      {msg && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</div>}

      {tab === 'dashboard' ? (
        <div className="space-y-2">
          {broadcasts.length === 0 && <p className="text-sm text-gray-400">No campaigns yet.</p>}
          {broadcasts.map((b) => (
            <div key={b.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">{b.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[b.status] ?? 'bg-gray-100'}`}>{b.status}</span>
              </div>
              <div className="mt-1 text-xs text-gray-400">{b.stats.total} recipients · {new Date(b.createdAt).toLocaleString()}</div>
              <StatBar stats={b.stats} />
            </div>
          ))}
        </div>
      ) : (
        <form className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
          <div>
            <label className="block text-sm font-medium text-gray-700">Campaign name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700">Template *</label>
              <select required value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Choose a template…</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.status})</option>)}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700">Segment</label>
              <select value={phonebookId} onChange={(e) => setPhonebookId(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">All contacts</option>
                {phonebooks.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.count})</option>)}
              </select>
            </div>
          </div>

          {estimate && (
            <div className="rounded-lg bg-brand/5 px-3 py-2 text-xs text-brand-dark">
              {estimate.sendable} sendable · {estimate.optedOut} opted-out (skipped) · {estimate.total} total
            </div>
          )}

          {(selectedTemplate?.placeholderCount ?? 0) > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Variable mapping</label>
              <p className="mb-2 text-xs text-gray-400">Map each {'{{n}}'} to a source: <code>name</code>, <code>attr:Var1</code>, or <code>text:Your text</code></p>
              {mapping.map((val, i) => (
                <div key={i} className="mb-1 flex items-center gap-2">
                  <span className="w-10 text-xs text-gray-500">{`{{${i + 1}}}`}</span>
                  <input list="varsrc" value={val} onChange={(e) => setMapping((m) => m.map((x, j) => (j === i ? e.target.value : x)))} className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm" />
                </div>
              ))}
              <datalist id="varsrc">
                <option value="name" />
                <option value="attr:Var1" />
                <option value="attr:Var2" />
                <option value="text:" />
              </datalist>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button onClick={(e) => createAndLaunch(e, false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Save draft</button>
            <button onClick={(e) => createAndLaunch(e, true)} className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-teal">Send now</button>
          </div>
        </form>
      )}
    </div>
  );
}
