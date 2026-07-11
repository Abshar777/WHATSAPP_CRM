'use client';

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { api, tokenStore } from '@/lib/api';

interface Phonebook {
  id: string;
  name: string;
  description: string | null;
  count: number;
}
interface Contact {
  id: string;
  waPhone: string;
  name: string | null;
  attributes: Record<string, string>;
  tags: string[];
  stage: string | null;
  optIn: boolean;
  phonebookIds: string[];
  createdAt: string;
}
interface ContactList {
  total: number;
  page: number;
  limit: number;
  contacts: Contact[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export default function ContactsPage() {
  const [phonebooks, setPhonebooks] = useState<Phonebook[]>([]);
  const [total, setTotal] = useState(0);
  const [activePb, setActivePb] = useState<string | null>(null); // null = all contacts
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [count, setCount] = useState(0);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', waPhone: '', var1: '', var2: '', tags: '', stage: '' });
  const [msg, setMsg] = useState('');

  const loadPhonebooks = useCallback(async () => {
    const data = await api<{ total: number; phonebooks: Phonebook[] }>('/phonebooks');
    setPhonebooks(data.phonebooks);
    setTotal(data.total);
  }, []);

  const loadContacts = useCallback(async () => {
    const params = new URLSearchParams();
    if (activePb) params.set('phonebookId', activePb);
    if (search.trim()) params.set('search', search.trim());
    params.set('limit', '200');
    const data = await api<ContactList>(`/contacts?${params.toString()}`);
    setContacts(data.contacts);
    setCount(data.total);
    setSelected(new Set());
  }, [activePb, search]);

  useEffect(() => { loadPhonebooks(); }, [loadPhonebooks]);
  useEffect(() => { loadContacts(); }, [loadContacts]);

  async function createPhonebook() {
    const name = window.prompt('New phonebook name:');
    if (!name?.trim()) return;
    try {
      await api('/phonebooks', { method: 'POST', body: JSON.stringify({ name: name.trim() }) });
      loadPhonebooks();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed');
    }
  }

  async function addContact(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/contacts', {
        method: 'POST',
        body: JSON.stringify({
          waPhone: form.waPhone,
          name: form.name || undefined,
          stage: form.stage || undefined,
          tags: form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : undefined,
          attributes: { ...(form.var1 ? { Var1: form.var1 } : {}), ...(form.var2 ? { Var2: form.var2 } : {}) },
          phonebookIds: activePb ? [activePb] : undefined,
        }),
      });
      setForm({ name: '', waPhone: '', var1: '', var2: '', tags: '', stage: '' });
      setShowAdd(false);
      loadContacts();
      loadPhonebooks();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to add');
    }
  }

  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const csv = await file.text();
    try {
      const res = await api<{ created: number; updated: number; skipped: number }>('/contacts/import', {
        method: 'POST',
        body: JSON.stringify({ csv, phonebookId: activePb ?? undefined }),
      });
      setMsg(`Import: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped`);
      loadContacts();
      loadPhonebooks();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Import failed');
    } finally {
      e.target.value = '';
    }
  }

  async function exportCsv() {
    // Fetch with auth then download the blob (the endpoint needs the bearer token).
    const params = activePb ? `?phonebookId=${activePb}` : '';
    const res = await fetch(`${API_URL}/contacts/export${params}`, {
      headers: { Authorization: `Bearer ${tokenStore.access}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function bulk(action: string, phonebookId?: string) {
    if (selected.size === 0) return;
    await api('/contacts/bulk', {
      method: 'POST',
      body: JSON.stringify({ contactIds: [...selected], action, phonebookId }),
    });
    loadContacts();
    loadPhonebooks();
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }
  const allSelected = contacts.length > 0 && selected.size === contacts.length;

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Phonebook sidebar */}
      <div className="flex w-56 shrink-0 flex-col rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Phonebooks</h2>
          <button onClick={createPhonebook} className="text-lg leading-none text-brand-dark" title="New phonebook">+</button>
        </div>
        <button
          onClick={() => setActivePb(null)}
          className={`flex items-center justify-between rounded px-2 py-1.5 text-sm ${activePb === null ? 'bg-brand/10 font-medium text-brand-dark' : 'text-gray-600 hover:bg-gray-50'}`}
        >
          <span>All contacts</span>
          <span className="text-xs text-gray-400">{total}</span>
        </button>
        <div className="mt-1 space-y-0.5 overflow-y-auto">
          {phonebooks.map((p) => (
            <button
              key={p.id}
              onClick={() => setActivePb(p.id)}
              className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm ${activePb === p.id ? 'bg-brand/10 font-medium text-brand-dark' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              <span className="truncate">{p.name}</span>
              <span className="text-xs text-gray-400">{p.count}</span>
            </button>
          ))}
          {phonebooks.length === 0 && <p className="px-2 py-1 text-xs text-gray-400">No phonebooks yet.</p>}
        </div>
      </div>

      {/* Contacts table */}
      <div className="flex min-w-0 flex-1 flex-col rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or number"
            className="w-56 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
          <span className="text-xs text-gray-400">{count} contacts</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setShowAdd((v) => !v)} className="rounded-lg bg-brand-dark px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-teal">Add contact</button>
            <label className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">
              Import CSV
              <input type="file" accept=".csv,text/csv" onChange={importCsv} className="hidden" />
            </label>
            <button onClick={exportCsv} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">Export</button>
          </div>
        </div>

        {msg && <div className="border-b border-gray-100 bg-brand/5 px-3 py-1.5 text-xs text-brand-dark">{msg}</div>}

        {showAdd && (
          <form onSubmit={addContact} className="flex flex-wrap items-end gap-2 border-b border-gray-100 bg-gray-50 p-3 text-sm">
            <input required value={form.waPhone} onChange={(e) => setForm({ ...form, waPhone: e.target.value })} placeholder="Phone *" className="w-40 rounded border border-gray-300 px-2 py-1" />
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="w-40 rounded border border-gray-300 px-2 py-1" />
            <input value={form.var1} onChange={(e) => setForm({ ...form, var1: e.target.value })} placeholder="Var1" className="w-24 rounded border border-gray-300 px-2 py-1" />
            <input value={form.var2} onChange={(e) => setForm({ ...form, var2: e.target.value })} placeholder="Var2" className="w-24 rounded border border-gray-300 px-2 py-1" />
            <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="tags,comma" className="w-32 rounded border border-gray-300 px-2 py-1" />
            <input value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} placeholder="Stage" className="w-28 rounded border border-gray-300 px-2 py-1" />
            <button type="submit" className="rounded bg-brand-dark px-3 py-1 text-white">Save</button>
          </form>
        )}

        {/* Bulk actions bar */}
        {selected.size > 0 && (
          <div className="flex items-center gap-2 border-b border-gray-100 bg-amber-50 px-3 py-2 text-xs">
            <span className="text-amber-800">{selected.size} selected</span>
            <select
              onChange={(e) => { if (e.target.value) { bulk('addToPhonebook', e.target.value); e.target.value = ''; } }}
              className="rounded border border-gray-300 px-2 py-1"
              defaultValue=""
            >
              <option value="">Add to phonebook…</option>
              {phonebooks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button onClick={() => bulk('optOut')} className="rounded border border-gray-300 px-2 py-1 text-gray-700 hover:bg-white">Opt out</button>
            <button onClick={() => bulk('delete')} className="rounded border border-red-200 px-2 py-1 text-red-600 hover:bg-white">Delete</button>
          </div>
        )}

        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="w-8 px-3 py-2">
                  <input type="checkbox" checked={allSelected} onChange={(e) => setSelected(e.target.checked ? new Set(contacts.map((c) => c.id)) : new Set())} />
                </th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Mobile</th>
                <th className="px-3 py-2">Var1</th>
                <th className="px-3 py-2">Var2</th>
                <th className="px-3 py-2">Tags</th>
                <th className="px-3 py-2">Stage</th>
                <th className="px-3 py-2">Opt-in</th>
                <th className="px-3 py-2">Added</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id} className={`border-t border-gray-50 hover:bg-gray-50 ${selected.has(c.id) ? 'bg-brand/5' : ''}`}>
                  <td className="px-3 py-2"><input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} /></td>
                  <td className="px-3 py-2 font-medium text-gray-900">{c.name ?? '—'}</td>
                  <td className="px-3 py-2 text-gray-600">{c.waPhone}</td>
                  <td className="px-3 py-2 text-gray-600">{c.attributes?.Var1 ?? '—'}</td>
                  <td className="px-3 py-2 text-gray-600">{c.attributes?.Var2 ?? '—'}</td>
                  <td className="px-3 py-2">
                    {c.tags.map((t) => <span key={t} className="mr-1 rounded bg-gray-100 px-1.5 text-[10px] text-gray-600">{t}</span>)}
                  </td>
                  <td className="px-3 py-2 text-gray-600">{c.stage ?? '—'}</td>
                  <td className="px-3 py-2">
                    {c.optIn ? <span className="text-green-600">✓</span> : <span className="text-red-500">opted out</span>}
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-400">{new Date(c.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {contacts.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-sm text-gray-400">No contacts.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
