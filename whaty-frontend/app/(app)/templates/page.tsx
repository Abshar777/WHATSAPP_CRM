'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Template {
  id: string;
  name: string;
  category: string;
  language: string;
  body: string;
  header: string | null;
  footer: string | null;
  placeholderCount: number;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  createdAt: string;
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING: 'bg-amber-100 text-amber-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-600',
};

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tab, setTab] = useState<'library' | 'create'>('library');
  const [step, setStep] = useState(1); // wizard: 1 Basic → 2 Content → 3 Review
  const [form, setForm] = useState({ name: '', category: 'MARKETING', language: 'en_US', header: '', body: '', footer: '' });
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setTemplates(await api<Template[]>('/templates'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const placeholderCount = new Set([...form.body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => m[1])).size;

  async function submitCreate(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/templates', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          language: form.language,
          body: form.body,
          header: form.header || undefined,
          footer: form.footer || undefined,
        }),
      });
      setForm({ name: '', category: 'MARKETING', language: 'en_US', header: '', body: '', footer: '' });
      setStep(1);
      setTab('library');
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create');
    }
  }

  async function submitToMeta(id: string) {
    setMsg('');
    try {
      await api(`/templates/${id}/submit`, { method: 'POST' });
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Submit failed');
    }
  }

  async function syncStatus() {
    setMsg('');
    try {
      const res = await api<{ synced: number; updated: number }>('/templates/sync', { method: 'POST' });
      setMsg(`Synced ${res.synced} templates from Meta (${res.updated} updated).`);
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Sync failed');
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this template?')) return;
    await api(`/templates/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold text-gray-900">Templates</h1>
        <div className="ml-4 flex gap-1 text-sm">
          <button onClick={() => setTab('library')} className={`rounded px-3 py-1 ${tab === 'library' ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}>Library</button>
          <button onClick={() => { setTab('create'); setStep(1); }} className={`rounded px-3 py-1 ${tab === 'create' ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}>Create Template</button>
        </div>
        {tab === 'library' && <button onClick={syncStatus} className="ml-auto rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">Sync from Meta</button>}
      </div>

      {msg && <div className="rounded-lg bg-brand/5 px-3 py-2 text-sm text-brand-dark">{msg}</div>}

      {tab === 'library' ? (
        <div className="space-y-2">
          {templates.length === 0 && <p className="text-sm text-gray-400">No templates yet. Create one to get started.</p>}
          {templates.map((t) => (
            <div key={t.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-gray-900">{t.name}</span>
                  <span className="ml-2 text-xs text-gray-400">{t.category} · {t.language} · {t.placeholderCount} vars</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[t.status]}`}>{t.status}</span>
                  {t.status === 'DRAFT' && <button onClick={() => submitToMeta(t.id)} className="rounded bg-brand-dark px-2 py-1 text-xs text-white">Submit to Meta</button>}
                  <button onClick={() => remove(t.id)} className="text-xs text-red-500">Delete</button>
                </div>
              </div>
              {t.header && <div className="mt-2 text-xs font-semibold text-gray-700">{t.header}</div>}
              <div className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{t.body}</div>
              {t.footer && <div className="mt-1 text-xs text-gray-400">{t.footer}</div>}
              {t.rejectionReason && <div className="mt-1 text-xs text-red-500">Rejected: {t.rejectionReason}</div>}
            </div>
          ))}
        </div>
      ) : (
        <form onSubmit={submitCreate} className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="mb-4 flex gap-2 text-xs">
            {['Basic', 'Content', 'Review'].map((label, i) => (
              <div key={label} className={`rounded-full px-3 py-1 ${step === i + 1 ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-500'}`}>{i + 1}. {label}</div>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Template name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} placeholder="e.g. promo_dubai" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                <p className="mt-1 text-xs text-gray-400">Lowercase letters, digits, underscores.</p>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">Category</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                    <option value="MARKETING">Marketing</option>
                    <option value="UTILITY">Utility</option>
                    <option value="AUTHENTICATION">Authentication</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">Language</label>
                  <input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <button type="button" onClick={() => form.name && setStep(2)} className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={!form.name}>Next</button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Header (optional)</label>
                <input value={form.header} onChange={(e) => setForm({ ...form, header: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Body * — use {'{{1}}'}, {'{{2}}'} for variables</label>
                <textarea required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} placeholder="Hi {{1}}, welcome to {{2}}!" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                <p className="mt-1 text-xs text-gray-400">{placeholderCount} variable(s) detected.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Footer (optional)</label>
                <input value={form.footer} onChange={(e) => setForm({ ...form, footer: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600">Back</button>
                <button type="button" onClick={() => form.body && setStep(3)} className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={!form.body}>Next</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Review before saving. It saves as a DRAFT — submit to Meta from the Library.</p>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                <div className="text-xs text-gray-400">{form.name} · {form.category} · {form.language}</div>
                {form.header && <div className="mt-2 text-sm font-semibold text-gray-800">{form.header}</div>}
                <div className="mt-1 whitespace-pre-wrap text-sm text-gray-800">{form.body}</div>
                {form.footer && <div className="mt-1 text-xs text-gray-400">{form.footer}</div>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(2)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600">Back</button>
                <button type="submit" className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white">Save template</button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
