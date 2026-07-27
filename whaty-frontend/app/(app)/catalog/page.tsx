'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Product {
  id: string;
  retailerId: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  imageUrl: string | null;
  category: string | null;
  availability: 'in_stock' | 'out_of_stock';
}
interface Order {
  id: string;
  items: { retailerId: string; name: string; quantity: number; price: number }[];
  total: number;
  currency: string;
  status: string;
  source: string;
  contact: { name: string | null; waPhone: string } | null;
  createdAt: string;
}
interface Stats {
  products: number;
  orders: number;
  revenue: number;
}

const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'completed', 'cancelled'];
const empty = { retailerId: '', name: '', price: '', currency: 'AED', category: '', imageUrl: '', description: '' };

export default function CatalogPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [tab, setTab] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, o, s] = await Promise.all([
        api<Product[]>('/products'),
        api<Order[]>('/orders'),
        api<Stats>('/catalog/stats'),
      ]);
      setProducts(p);
      setOrders(o);
      setStats(s);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to load');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function addProduct() {
    if (!form.retailerId || !form.name || !form.price) {
      setMsg('SKU, name and price are required');
      return;
    }
    try {
      await api('/products', {
        method: 'POST',
        body: JSON.stringify({
          retailerId: form.retailerId,
          name: form.name,
          price: Number(form.price),
          currency: form.currency || 'AED',
          category: form.category || undefined,
          imageUrl: form.imageUrl || undefined,
          description: form.description || undefined,
        }),
      });
      setForm({ ...empty });
      setAdding(false);
      setMsg('');
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to add');
    }
  }

  async function del(id: string) {
    if (!confirm('Delete this product?')) return;
    await api(`/products/${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }
  async function setStatus(id: string, status: string) {
    await api(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(() => {});
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Catalog &amp; Orders</h1>
        <p className="text-sm text-gray-500">Manage your WhatsApp product catalog and incoming orders.</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Products', stats?.products ?? '—'],
          ['Orders', stats?.orders ?? '—'],
          ['Revenue', stats ? `AED ${stats.revenue.toLocaleString()}` : '—'],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="text-sm text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
          </div>
        ))}
      </div>

      {msg && <p className="text-sm text-red-600">{msg}</p>}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200">
        {(['products', 'orders'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize ${tab === t ? 'border-b-2 border-brand text-brand-dark' : 'text-gray-500'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'products' ? (
        <div className="space-y-4">
          {canEdit && (
            <div>
              {adding ? (
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <input placeholder="SKU / retailer id" value={form.retailerId} onChange={(e) => setForm({ ...form, retailerId: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                    <input placeholder="Product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                    <input placeholder="Price" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                    <input placeholder="Currency (AED)" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                    <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                    <input placeholder="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button onClick={addProduct} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Save product</button>
                    <button onClick={() => { setAdding(false); setForm({ ...empty }); }} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600">Cancel</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setAdding(true)} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">+ Add product</button>
              )}
            </div>
          )}

          {products.length === 0 ? (
            <p className="text-sm text-gray-400">No products yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <div key={p.id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-4">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt={p.name} className="mb-3 h-32 w-full rounded-lg object-cover" />
                  ) : (
                    <div className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-gray-100 text-gray-300">no image</div>
                  )}
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900">{p.name}</h3>
                      <div className="text-xs text-gray-400">SKU {p.retailerId}{p.category ? ` · ${p.category}` : ''}</div>
                    </div>
                    <span className={`rounded px-2 py-0.5 text-[10px] ${p.availability === 'in_stock' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                      {p.availability === 'in_stock' ? 'In stock' : 'Out'}
                    </span>
                  </div>
                  <div className="mt-2 text-lg font-semibold text-brand-dark">{p.currency} {p.price.toLocaleString()}</div>
                  {canEdit && <button onClick={() => del(p.id)} className="mt-2 self-start text-xs text-red-600 hover:underline">Delete</button>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          {orders.length === 0 ? (
            <p className="text-sm text-gray-400">No orders yet. Orders placed via the WhatsApp catalog appear here automatically.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-gray-400">
                  <th className="pb-2">Customer</th><th className="pb-2">Items</th><th className="pb-2">Total</th><th className="pb-2">Source</th><th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-gray-100">
                    <td className="py-2 text-gray-800">{o.contact?.name ?? o.contact?.waPhone ?? '—'}</td>
                    <td className="py-2 text-gray-500">{o.items.length}</td>
                    <td className="py-2 text-gray-800">{o.currency} {o.total.toLocaleString()}</td>
                    <td className="py-2 text-gray-400">{o.source}</td>
                    <td className="py-2">
                      <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className="rounded border border-gray-300 px-2 py-1 text-xs">
                        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
