'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Plan { id: string; name: string; priceAED: number; includedSeats: number; messageLimit: number; contactLimit: number; features: string[]; }
interface Usage { used: number; limit: number; }
interface Billing {
  plan: { id: string; name: string; priceAED: number; features: string[] };
  extraSeats: number;
  seatPriceAED: number;
  monthlyTotalAED: number;
  renewsAt: string | null;
  usage: { seats: Usage; contacts: Usage; messages: Usage };
  availablePlans: Plan[];
}

function UsageBar({ label, u }: { label: string; u: Usage }) {
  const pct = u.limit ? Math.min(100, Math.round((u.used / u.limit) * 100)) : 0;
  const over = u.used > u.limit;
  return (
    <div className="mb-3">
      <div className="mb-1 flex justify-between text-sm"><span className="text-gray-600">{label}</span><span className={over ? 'text-red-600' : 'text-gray-800'}>{u.used.toLocaleString()} / {u.limit.toLocaleString()}</span></div>
      <div className="h-2 rounded bg-gray-100"><div className={`h-2 rounded ${over ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default function BillingPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [data, setData] = useState<Billing | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try { setData(await api<Billing>('/billing')); } catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function changePlan(planId: string) {
    if (!confirm(`Switch to the ${planId} plan?`)) return;
    try { setData(await api<Billing>('/billing/plan', { method: 'POST', body: JSON.stringify({ planId }) })); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }
  async function setSeats(extraSeats: number) {
    if (extraSeats < 0) return;
    try { setData(await api<Billing>('/billing/seats', { method: 'POST', body: JSON.stringify({ extraSeats }) })); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Failed'); }
  }

  if (msg) return <p className="text-sm text-red-600">{msg}</p>;
  if (!data) return <p className="text-sm text-gray-400">Loading billing…</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Billing &amp; Subscription</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Current plan + usage */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase text-gray-400">Current plan</div>
              <div className="text-2xl font-semibold text-gray-900">{data.plan.name}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-semibold text-brand-dark">AED {data.monthlyTotalAED.toLocaleString()}</div>
              <div className="text-xs text-gray-400">/ month{data.extraSeats > 0 && ` (incl. ${data.extraSeats} seats)`}</div>
            </div>
          </div>
          {data.renewsAt && <p className="mt-2 text-xs text-gray-400">Renews {new Date(data.renewsAt).toLocaleDateString()}</p>}
          <div className="mt-4 border-t border-gray-100 pt-4">
            <UsageBar label="Agent seats" u={data.usage.seats} />
            <UsageBar label="Contacts" u={data.usage.contacts} />
            <UsageBar label="Messages (cycle)" u={data.usage.messages} />
          </div>
        </div>

        {/* Seat add-ons */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-gray-900">Agent seat add-ons</h2>
          <p className="mt-1 text-sm text-gray-500">Extra seats beyond your plan, at AED {data.seatPriceAED}/seat per month.</p>
          <div className="mt-4 flex items-center gap-3">
            <button disabled={!isAdmin} onClick={() => setSeats(data.extraSeats - 1)} className="h-9 w-9 rounded-lg border border-gray-300 text-lg disabled:opacity-40">−</button>
            <span className="w-10 text-center text-lg font-semibold">{data.extraSeats}</span>
            <button disabled={!isAdmin} onClick={() => setSeats(data.extraSeats + 1)} className="h-9 w-9 rounded-lg border border-gray-300 text-lg disabled:opacity-40">+</button>
            <span className="text-sm text-gray-500">= AED {(data.extraSeats * data.seatPriceAED).toLocaleString()}/mo</span>
          </div>
          {!isAdmin && <p className="mt-2 text-xs text-gray-400">Only admins can change seats.</p>}
        </div>
      </div>

      {/* Plans */}
      <div>
        <h2 className="mb-3 font-semibold text-gray-900">Plans</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {data.availablePlans.map((p) => {
            const current = p.id === data.plan.id;
            return (
              <div key={p.id} className={`rounded-xl border p-5 ${current ? 'border-brand ring-1 ring-brand' : 'border-gray-200'} bg-white`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">{p.name}</h3>
                  {current && <span className="rounded bg-brand/10 px-2 py-0.5 text-xs text-brand-dark">Current</span>}
                </div>
                <div className="mt-1 text-2xl font-bold text-gray-900">AED {p.priceAED.toLocaleString()}<span className="text-sm font-normal text-gray-400">/mo</span></div>
                <ul className="mt-3 space-y-1 text-sm text-gray-600">
                  {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-brand">✓</span> {f}</li>)}
                </ul>
                <button
                  disabled={current || !isAdmin}
                  onClick={() => changePlan(p.id)}
                  className={`mt-4 w-full rounded-lg py-2 text-sm font-medium ${current ? 'bg-gray-100 text-gray-400' : 'bg-brand text-white hover:bg-brand-dark'} disabled:opacity-60`}
                >
                  {current ? 'Current plan' : `Switch to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-gray-400">Plan changes take effect immediately in this demo (no payment is processed).</p>
      </div>
    </div>
  );
}
