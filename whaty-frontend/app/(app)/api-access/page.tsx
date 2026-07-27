'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revoked: boolean;
  createdAt: string;
}
interface CreatedKey extends ApiKey {
  key: string;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api') + '/public/v1';

export default function ApiAccessPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<CreatedKey | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setKeys(await api<ApiKey[]>('/api-keys'));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to load keys');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function createKey() {
    if (name.trim().length < 2) return;
    try {
      const k = await api<CreatedKey>('/api-keys', { method: 'POST', body: JSON.stringify({ name }) });
      setCreated(k);
      setName('');
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to create key');
    }
  }

  async function revoke(id: string) {
    if (!confirm('Revoke this API key? Apps using it will stop working.')) return;
    await api(`/api-keys/${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">API Access</h1>
        <p className="text-sm text-gray-500">Programmatic access to your WhatsApp CRM via the REST API.</p>
      </div>

      {msg && <p className="text-sm text-red-600">{msg}</p>}

      {/* One-time key reveal */}
      {created && (
        <div className="rounded-xl border border-brand bg-brand/5 p-4">
          <div className="text-sm font-medium text-brand-dark">
            Key “{created.name}” created — copy it now, it won’t be shown again.
          </div>
          <code className="mt-2 block break-all rounded bg-white p-2 text-sm text-gray-800">{created.key}</code>
          <button onClick={() => setCreated(null)} className="mt-2 text-xs text-gray-500 underline">
            Done
          </button>
        </div>
      )}

      {/* Keys list */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Your API keys</h2>
          {isAdmin && (
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Key name (e.g. Zapier)"
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
              />
              <button onClick={createKey} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
                + Create key
              </button>
            </div>
          )}
        </div>
        <div className="mt-4">
          {keys.length === 0 ? (
            <p className="text-sm text-gray-400">No API keys yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-gray-400">
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Key</th>
                  <th className="pb-2">Last used</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.id} className="border-t border-gray-100">
                    <td className="py-2 text-gray-800">{k.name}</td>
                    <td className="py-2 font-mono text-gray-500">{k.prefix}</td>
                    <td className="py-2 text-gray-500">{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : '—'}</td>
                    <td className="py-2">
                      {k.revoked ? (
                        <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-600">Revoked</span>
                      ) : (
                        <span className="rounded bg-green-50 px-2 py-0.5 text-xs text-green-700">Active</span>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      {isAdmin && !k.revoked && (
                        <button onClick={() => revoke(k.id)} className="text-xs text-red-600 hover:underline">
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Docs */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Quick start</h2>
        <p className="mt-1 text-sm text-gray-500">
          Authenticate with the header <code className="rounded bg-gray-100 px-1">X-API-Key: &lt;your key&gt;</code>.
        </p>
        <div className="mt-3 space-y-3 text-sm">
          <div>
            <div className="text-xs uppercase text-gray-400">Base URL</div>
            <code className="block rounded bg-gray-900 p-2 text-gray-100">{API_BASE}</code>
          </div>
          <div>
            <div className="text-xs uppercase text-gray-400">Send a message</div>
            <pre className="overflow-x-auto rounded bg-gray-900 p-3 text-xs text-gray-100">{`curl -X POST ${API_BASE}/messages \\
  -H "X-API-Key: wk_xxx" \\
  -H "Content-Type: application/json" \\
  -d '{"to":"9715xxxxxxxx","type":"text","text":{"body":"Hello from the API"}}'`}</pre>
          </div>
          <div>
            <div className="text-xs uppercase text-gray-400">Endpoints</div>
            <ul className="mt-1 space-y-1 font-mono text-xs text-gray-600">
              <li>GET&nbsp;&nbsp;/me</li>
              <li>GET&nbsp;&nbsp;/contacts?limit=50</li>
              <li>POST&nbsp;/contacts</li>
              <li>POST&nbsp;/messages</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
