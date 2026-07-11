'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import FlowBuilder, { type BotDef } from '@/components/FlowBuilder';

interface BotSummary {
  id: string;
  name: string;
  enabled: boolean;
  matchAll: boolean;
  triggerKeywords: string[];
  nodeCount: number;
  updatedAt: string;
}

interface Prebuilt {
  key: string;
  name: string;
  description: string;
}

export default function AutomationsPage() {
  const [bots, setBots] = useState<BotSummary[]>([]);
  const [prebuilt, setPrebuilt] = useState<Prebuilt[]>([]);
  const [editing, setEditing] = useState<BotDef | null>(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [list, tpl] = await Promise.all([api<BotSummary[]>('/chatbots'), api<Prebuilt[]>('/chatbots/templates')]);
    setBots(list);
    setPrebuilt(tpl);
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function openBot(id: string) {
    const bot = await api<BotDef>(`/chatbots/${id}`);
    setEditing(bot);
  }

  async function createBlank() {
    setMsg('');
    try {
      const bot = await api<BotDef>('/chatbots', {
        method: 'POST',
        body: JSON.stringify({
          name: 'New chatbot',
          triggerKeywords: ['hi', 'hello'],
          nodes: [
            { id: 'trigger', type: 'trigger', position: { x: 240, y: 60 }, data: {} },
            { id: 'welcome', type: 'message', position: { x: 240, y: 200 }, data: { text: 'Hi! 👋 How can I help?' } },
          ],
          edges: [{ id: 'e1', source: 'trigger', target: 'welcome' }],
        }),
      });
      await load();
      setEditing(bot);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Create failed');
    }
  }

  async function createFromTemplate(key: string) {
    setMsg('');
    try {
      const bot = await api<BotDef>('/chatbots/from-template', { method: 'POST', body: JSON.stringify({ key }) });
      await load();
      setEditing(bot);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Create failed');
    }
  }

  async function toggle(bot: BotSummary) {
    await api(`/chatbots/${bot.id}/toggle`, { method: 'PATCH', body: JSON.stringify({ enabled: !bot.enabled }) });
    load();
  }

  async function remove(bot: BotSummary) {
    if (!window.confirm(`Delete "${bot.name}"?`)) return;
    await api(`/chatbots/${bot.id}`, { method: 'DELETE' });
    load();
  }

  if (editing) {
    return (
      <div className="space-y-3">
        <button onClick={() => { setEditing(null); load(); }} className="text-sm text-brand-dark">← Back to automations</button>
        <FlowBuilder bot={editing} onSaved={load} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Automations</h1>
          <p className="text-sm text-gray-500">Build WhatsApp chatbots and AI-powered auto-replies.</p>
        </div>
        <button onClick={createBlank} className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white">+ New chatbot</button>
      </div>

      {msg && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</div>}

      {/* prebuilt templates */}
      <div>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-400">Start from a template</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {prebuilt.map((t) => (
            <button key={t.key} onClick={() => createFromTemplate(t.key)} className="rounded-xl border border-gray-200 bg-white p-4 text-left transition hover:border-brand hover:shadow-sm">
              <div className="font-medium text-gray-900">{t.name}</div>
              <div className="mt-1 text-xs text-gray-500">{t.description}</div>
              <div className="mt-3 text-xs font-medium text-brand-dark">Use this →</div>
            </button>
          ))}
        </div>
      </div>

      {/* existing bots */}
      <div>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-400">Your chatbots</h2>
        {loading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : bots.length === 0 ? (
          <p className="text-sm text-gray-400">No chatbots yet. Create one from a template or start blank.</p>
        ) : (
          <div className="space-y-2">
            {bots.map((b) => (
              <div key={b.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">{b.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${b.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{b.enabled ? 'LIVE' : 'OFF'}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-gray-400">
                    {b.nodeCount} step(s) · {b.matchAll ? 'any message' : (b.triggerKeywords.join(', ') || 'no keywords')}
                  </div>
                </div>
                <button onClick={() => toggle(b)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${b.enabled ? 'bg-gray-100 text-gray-600' : 'bg-green-600 text-white'}`}>{b.enabled ? 'Disable' : 'Enable'}</button>
                <button onClick={() => openBot(b.id)} className="rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-medium text-white">Edit</button>
                <button onClick={() => remove(b)} className="text-xs text-red-500">Delete</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
