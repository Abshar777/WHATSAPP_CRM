'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

type TriggerType = 'contact_created' | 'conversation_created' | 'inbound_keyword';
type ActionType = 'add_tag' | 'set_stage' | 'add_to_phonebook' | 'assign_agent' | 'send_template' | 'webhook';

interface Action {
  type: ActionType;
  tag?: string;
  stage?: string;
  phonebookId?: string;
  assignTo?: string;
  templateName?: string;
  templateLang?: string;
  url?: string;
}
interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: { type: TriggerType; keywords: string[]; matchType: 'any' | 'all' };
  actions: Action[];
  runCount: number;
}

const TRIGGER_LABEL: Record<TriggerType, string> = {
  contact_created: 'New contact created',
  conversation_created: 'New conversation started',
  inbound_keyword: 'Inbound message keyword',
};
const ACTION_LABEL: Record<ActionType, string> = {
  add_tag: 'Add tag',
  set_stage: 'Set stage',
  add_to_phonebook: 'Add to phonebook',
  assign_agent: 'Assign agent',
  send_template: 'Send template',
  webhook: 'Call webhook',
};

export default function AutomationRulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [msg, setMsg] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<TriggerType>('inbound_keyword');
  const [keywords, setKeywords] = useState('');
  const [actions, setActions] = useState<Action[]>([{ type: 'add_tag', tag: '' }]);

  const load = useCallback(async () => {
    setRules(await api<Rule[]>('/automation-rules'));
  }, []);

  useEffect(() => {
    load().catch((e) => setMsg(e.message));
  }, [load]);

  function updateAction(i: number, patch: Partial<Action>) {
    setActions((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  }

  async function createRule(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/automation-rules', {
        method: 'POST',
        body: JSON.stringify({
          name,
          trigger: {
            type: triggerType,
            keywords: triggerType === 'inbound_keyword' ? keywords.split(',').map((k) => k.trim()).filter(Boolean) : [],
            matchType: 'any',
          },
          actions,
        }),
      });
      setName('');
      setKeywords('');
      setActions([{ type: 'add_tag', tag: '' }]);
      setShowAdd(false);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function toggle(id: string) {
    await api(`/automation-rules/${id}/toggle`, { method: 'PATCH' }).catch((e) => setMsg(e.message));
    await load();
  }
  async function remove(id: string) {
    if (!confirm('Delete this rule?')) return;
    await api(`/automation-rules/${id}`, { method: 'DELETE' }).catch((e) => setMsg(e.message));
    await load();
  }

  function actionField(a: Action, i: number) {
    switch (a.type) {
      case 'add_tag':
        return <input placeholder="tag" value={a.tag ?? ''} onChange={(e) => updateAction(i, { tag: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm" />;
      case 'set_stage':
        return <input placeholder="stage e.g. Lead" value={a.stage ?? ''} onChange={(e) => updateAction(i, { stage: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm" />;
      case 'add_to_phonebook':
        return <input placeholder="phonebook id" value={a.phonebookId ?? ''} onChange={(e) => updateAction(i, { phonebookId: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm" />;
      case 'assign_agent':
        return <input placeholder="userId or 'auto'" value={a.assignTo ?? ''} onChange={(e) => updateAction(i, { assignTo: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm" />;
      case 'send_template':
        return (
          <span className="flex gap-1">
            <input placeholder="template name" value={a.templateName ?? ''} onChange={(e) => updateAction(i, { templateName: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm" />
            <input placeholder="lang (en_US)" value={a.templateLang ?? ''} onChange={(e) => updateAction(i, { templateLang: e.target.value })} className="w-24 rounded border border-gray-300 px-2 py-1 text-sm" />
          </span>
        );
      case 'webhook':
        return <input placeholder="https://..." value={a.url ?? ''} onChange={(e) => updateAction(i, { url: e.target.value })} className="w-72 rounded border border-gray-300 px-2 py-1 text-sm" />;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Automation Rules</h1>
          <p className="text-sm text-gray-500">When a trigger fires, run actions automatically.</p>
        </div>
        <button onClick={() => setShowAdd((s) => !s)} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
          {showAdd ? 'Cancel' : '+ New rule'}
        </button>
      </div>

      {msg && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</p>}

      {showAdd && (
        <form onSubmit={createRule} className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
          <input required placeholder="Rule name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-600">When</span>
            <select value={triggerType} onChange={(e) => setTriggerType(e.target.value as TriggerType)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
              {Object.entries(TRIGGER_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {triggerType === 'inbound_keyword' && (
              <input placeholder="keywords, comma separated" value={keywords} onChange={(e) => setKeywords(e.target.value)} className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            )}
          </div>
          <div className="space-y-2">
            <span className="text-sm font-medium text-gray-600">Then</span>
            {actions.map((a, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <select value={a.type} onChange={(e) => updateAction(i, { type: e.target.value as ActionType })} className="rounded border border-gray-300 px-2 py-1 text-sm">
                  {Object.entries(ACTION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {actionField(a, i)}
                {actions.length > 1 && <button type="button" onClick={() => setActions((p) => p.filter((_, idx) => idx !== i))} className="text-xs text-red-400">remove</button>}
              </div>
            ))}
            <button type="button" onClick={() => setActions((p) => [...p, { type: 'add_tag', tag: '' }])} className="text-xs text-brand-dark">+ add action</button>
          </div>
          <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Create rule</button>
        </form>
      )}

      <div className="space-y-3">
        {rules.length === 0 && <p className="text-sm text-gray-400">No automation rules yet.</p>}
        {rules.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900">{r.name}</span>
                <span className="text-xs text-gray-400">· ran {r.runCount}×</span>
              </div>
              <div className="mt-1 text-sm text-gray-500">
                <span className="text-gray-700">{TRIGGER_LABEL[r.trigger.type]}</span>
                {r.trigger.keywords.length > 0 && <span className="text-gray-400"> [{r.trigger.keywords.join(', ')}]</span>}
                {' → '}
                {r.actions.map((a) => ACTION_LABEL[a.type]).join(', ')}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => toggle(r.id)} className={`rounded px-2 py-1 text-xs ${r.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {r.enabled ? 'Enabled' : 'Disabled'}
              </button>
              <button onClick={() => remove(r.id)} className="text-xs text-red-400 hover:text-red-600">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
