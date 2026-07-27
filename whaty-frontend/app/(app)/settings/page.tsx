'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Settings {
  id: string;
  name: string;
  plan: string;
  about: string | null;
  website: string | null;
  industry: string | null;
  timezone: string;
  notifyNewConversation: boolean;
  notifyCampaignComplete: boolean;
}
interface Conversational { iceBreakers: string[]; commands: { command: string; description: string }[]; greeting: string | null; }
interface Protection { enabled: boolean; minDelaySeconds: number; maxPerContactPerDay: number; warmup: boolean; }

export default function SettingsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [s, setS] = useState<Settings | null>(null);
  const [conv, setConv] = useState<Conversational | null>(null);
  const [prot, setProt] = useState<Protection | null>(null);
  const [msg, setMsg] = useState('');
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const [st, cv, pr] = await Promise.all([
        api<Settings>('/settings'),
        api<Conversational>('/settings/conversational'),
        api<Protection>('/settings/protection'),
      ]);
      setS(st);
      setConv(cv);
      setProt(pr);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function saveConversational() {
    if (!conv) return;
    try {
      setConv(await api<Conversational>('/settings/conversational', {
        method: 'PUT',
        body: JSON.stringify({ iceBreakers: conv.iceBreakers.filter(Boolean), greeting: conv.greeting }),
      }));
      setSaved(true);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }
  async function saveProtection() {
    if (!prot) return;
    try {
      setProt(await api<Protection>('/settings/protection', { method: 'PUT', body: JSON.stringify(prot) }));
      setSaved(true);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!s) return;
    setMsg('');
    setSaved(false);
    try {
      const updated = await api<Settings>('/settings', {
        method: 'PUT',
        body: JSON.stringify({
          name: s.name,
          about: s.about,
          website: s.website,
          industry: s.industry,
          timezone: s.timezone,
          notifyNewConversation: s.notifyNewConversation,
          notifyCampaignComplete: s.notifyCampaignComplete,
        }),
      });
      setS(updated);
      setSaved(true);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    }
  }

  if (msg && !s) return <p className="text-sm text-red-600">{msg}</p>;
  if (!s) return <p className="text-sm text-gray-400">Loading settings…</p>;

  const field = (label: string, key: keyof Settings, placeholder = '') => (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      <input
        disabled={!canEdit}
        value={(s[key] as string) ?? ''}
        placeholder={placeholder}
        onChange={(e) => setS({ ...s, [key]: e.target.value })}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50"
      />
    </label>
  );

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>

      <form onSubmit={save} className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Business profile</h2>
        {field('Organization name', 'name')}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">About</span>
          <textarea disabled={!canEdit} value={s.about ?? ''} onChange={(e) => setS({ ...s, about: e.target.value })} rows={3} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('Website', 'website', 'https://example.com')}
          {field('Industry', 'industry', 'e.g. Education')}
        </div>
        {field('Timezone', 'timezone', 'UTC')}

        <div className="border-t border-gray-100 pt-4">
          <h2 className="font-semibold text-gray-900">Notifications</h2>
          <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" disabled={!canEdit} checked={s.notifyNewConversation} onChange={(e) => setS({ ...s, notifyNewConversation: e.target.checked })} />
            Notify on new conversation
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" disabled={!canEdit} checked={s.notifyCampaignComplete} onChange={(e) => setS({ ...s, notifyCampaignComplete: e.target.checked })} />
            Notify when a campaign completes
          </label>
        </div>

        {canEdit && (
          <div className="flex items-center gap-3">
            <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Save changes</button>
            {saved && <span className="text-sm text-green-600">Saved ✓</span>}
            {msg && <span className="text-sm text-red-600">{msg}</span>}
          </div>
        )}
        {!canEdit && <p className="text-xs text-gray-400">Only admins and managers can edit settings.</p>}
      </form>

      {/* Conversational Components */}
      {conv && (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
          <div>
            <h2 className="font-semibold text-gray-900">Conversational Components</h2>
            <p className="text-sm text-gray-500">Ice-breakers and a greeting shown when customers first open the chat.</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Ice-breakers (one per line, max 4)</span>
            <textarea
              disabled={!canEdit}
              rows={4}
              value={conv.iceBreakers.join('\n')}
              onChange={(e) => setConv({ ...conv, iceBreakers: e.target.value.split('\n').slice(0, 4) })}
              placeholder={'Book an appointment\nSee our prices\nTalk to support'}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Greeting message</span>
            <textarea disabled={!canEdit} rows={2} value={conv.greeting ?? ''} onChange={(e) => setConv({ ...conv, greeting: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
          </label>
          {canEdit && <button onClick={saveConversational} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Save components</button>}
        </div>
      )}

      {/* Protection Mode */}
      {prot && (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">Protection Mode</h2>
              <p className="text-sm text-gray-500">Throttle outbound messages to reduce the risk of your number being blocked.</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" disabled={!canEdit} checked={prot.enabled} onChange={(e) => setProt({ ...prot, enabled: e.target.checked })} />
              Enabled
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Min delay between sends (seconds)</span>
              <input type="number" disabled={!canEdit} value={prot.minDelaySeconds} onChange={(e) => setProt({ ...prot, minDelaySeconds: Number(e.target.value) })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Max messages / contact / day</span>
              <input type="number" disabled={!canEdit} value={prot.maxPerContactPerDay} onChange={(e) => setProt({ ...prot, maxPerContactPerDay: Number(e.target.value) })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" disabled={!canEdit} checked={prot.warmup} onChange={(e) => setProt({ ...prot, warmup: e.target.checked })} />
            Warm-up mode (gradually ramp volume for a new number)
          </label>
          {canEdit && <button onClick={saveProtection} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Save protection</button>}
        </div>
      )}
    </div>
  );
}
