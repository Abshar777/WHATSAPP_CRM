'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Integration {
  type: string;
  name: string;
  description: string;
  category: string;
  connected: boolean;
  enabled: boolean;
  config: Record<string, unknown>;
  connectedAt: string | null;
}

// Config fields shown in the connect form, per integration type.
const FIELDS: Record<string, { key: string; label: string; placeholder?: string }[]> = {
  shopify: [
    { key: 'storeDomain', label: 'Store domain', placeholder: 'my-store.myshopify.com' },
    { key: 'accessToken', label: 'Admin API access token' },
  ],
  hubspot: [{ key: 'accessToken', label: 'Private app token' }],
  zoho: [{ key: 'accessToken', label: 'OAuth token' }, { key: 'region', label: 'Region', placeholder: 'com / eu / in' }],
  google_sheets: [{ key: 'spreadsheetId', label: 'Spreadsheet ID' }],
  google_auth: [
    { key: 'clientId', label: 'OAuth client ID' },
    { key: 'clientSecret', label: 'OAuth client secret' },
  ],
  webhook: [{ key: 'url', label: 'Endpoint URL', placeholder: 'https://example.com/hook' }],
};

export default function IntegrationsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [items, setItems] = useState<Integration[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await api<Integration[]>('/integrations'));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function connect(type: string) {
    try {
      await api('/integrations', { method: 'POST', body: JSON.stringify({ type, config: form }) });
      setEditing(null);
      setForm({});
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to connect');
    }
  }
  async function toggle(type: string, enabled: boolean) {
    await api(`/integrations/${type}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }).catch(() => {});
    load();
  }
  async function disconnect(type: string) {
    if (!confirm('Disconnect this integration?')) return;
    await api(`/integrations/${type}`, { method: 'DELETE' }).catch(() => {});
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Integrations</h1>
        <p className="text-sm text-gray-500">Connect your store, CRM, and other tools to WhatsApp.</p>
      </div>
      {msg && <p className="text-sm text-red-600">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <div key={it.type} className="flex flex-col rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">{it.name}</h3>
                <span className="text-[10px] uppercase text-gray-400">{it.category}</span>
              </div>
              {it.connected && (
                <span className="rounded bg-green-50 px-2 py-0.5 text-xs text-green-700">Connected</span>
              )}
            </div>
            <p className="mt-2 flex-1 text-sm text-gray-500">{it.description}</p>

            {editing === it.type ? (
              <div className="mt-3 space-y-2">
                {(FIELDS[it.type] ?? []).map((f) => (
                  <input
                    key={f.key}
                    placeholder={f.label + (f.placeholder ? ` (${f.placeholder})` : '')}
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                  />
                ))}
                <div className="flex gap-2">
                  <button onClick={() => connect(it.type)} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
                    Save
                  </button>
                  <button onClick={() => { setEditing(null); setForm({}); }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-3">
                {it.connected ? (
                  <>
                    <label className="flex items-center gap-1 text-sm text-gray-600">
                      <input type="checkbox" checked={it.enabled} disabled={!canEdit} onChange={(e) => toggle(it.type, e.target.checked)} />
                      Enabled
                    </label>
                    <button disabled={!canEdit} onClick={() => disconnect(it.type)} className="text-sm text-red-600 hover:underline disabled:opacity-40">
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button
                    disabled={!canEdit}
                    onClick={() => { setEditing(it.type); setForm({}); }}
                    className="rounded-lg border border-brand px-3 py-1.5 text-sm font-medium text-brand-dark hover:bg-brand/5 disabled:opacity-40"
                  >
                    Connect
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      {!canEdit && <p className="text-xs text-gray-400">Only admins and managers can change integrations.</p>}
    </div>
  );
}
