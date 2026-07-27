'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Overview {
  totals: { contacts: number; optedIn: number; conversations: number; openConversations: number; messagesSent: number; messagesReceived: number };
  conversationsByStatus: { OPEN: number; PENDING: number; CLOSED: number };
  messagesByDay: { date: string; inbound: number; outbound: number }[];
  deliveryFunnel: { sent: number; delivered: number; read: number; failed: number };
  pipeline: { stage: string; count: number }[];
  agentLeaderboard: { userId: string; name: string; chatsHandled: number; openChats: number }[];
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Overview | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>(`/analytics/overview?days=${days}`));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  if (msg) return <p className="text-sm text-red-600">{msg}</p>;
  if (!data) return <p className="text-sm text-gray-400">Loading analytics…</p>;

  const maxDay = Math.max(1, ...data.messagesByDay.map((d) => d.inbound + d.outbound));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>
        <div className="flex gap-1 rounded-lg border border-gray-200 p-0.5">
          {[7, 30, 90].map((d) => (
            <button key={d} onClick={() => setDays(d)} className={`rounded px-3 py-1 text-sm ${days === d ? 'bg-brand text-white' : 'text-gray-600'}`}>{d}D</button>
          ))}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Contacts', data.totals.contacts],
          ['Opted in', data.totals.optedIn],
          ['Conversations', data.totals.conversations],
          ['Open now', data.totals.openConversations],
          ['Sent', data.totals.messagesSent],
          ['Received', data.totals.messagesReceived],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="text-xs uppercase text-gray-400">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">{value as number}</div>
          </div>
        ))}
      </div>

      {/* Messages by day */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-gray-900">Message activity</h2>
        <div className="flex h-40 items-end gap-1">
          {data.messagesByDay.map((d) => (
            <div key={d.date} className="group flex flex-1 flex-col justify-end" title={`${d.date}: ${d.inbound} in / ${d.outbound} out`}>
              <div className="w-full rounded-t bg-blue-400" style={{ height: `${(d.inbound / maxDay) * 100}%` }} />
              <div className="w-full bg-brand" style={{ height: `${(d.outbound / maxDay) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-blue-400" /> Inbound</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-brand" /> Outbound</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Delivery funnel */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="mb-4 font-semibold text-gray-900">Outbound delivery</h2>
          {([['Sent', data.deliveryFunnel.sent, 'bg-brand'], ['Delivered', data.deliveryFunnel.delivered, 'bg-blue-400'], ['Read', data.deliveryFunnel.read, 'bg-sky-500'], ['Failed', data.deliveryFunnel.failed, 'bg-red-400']] as [string, number, string][]).map(([label, val, color]) => {
            const pct = data.deliveryFunnel.sent ? Math.round((val / data.deliveryFunnel.sent) * 100) : 0;
            return (
              <div key={label} className="mb-3">
                <div className="mb-1 flex justify-between text-sm"><span className="text-gray-600">{label}</span><span className="text-gray-800">{val}</span></div>
                <div className="h-2 rounded bg-gray-100"><div className={`h-2 rounded ${color}`} style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>

        {/* Pipeline */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="mb-4 font-semibold text-gray-900">Contact pipeline</h2>
          {data.pipeline.length === 0 && <p className="text-sm text-gray-400">No stage data.</p>}
          {data.pipeline.map((p) => {
            const max = Math.max(1, ...data.pipeline.map((x) => x.count));
            return (
              <div key={p.stage} className="mb-3">
                <div className="mb-1 flex justify-between text-sm"><span className="text-gray-600">{p.stage}</span><span className="text-gray-800">{p.count}</span></div>
                <div className="h-2 rounded bg-gray-100"><div className="h-2 rounded bg-brand-dark" style={{ width: `${(p.count / max) * 100}%` }} /></div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agent leaderboard */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-gray-900">Agent leaderboard</h2>
        {data.agentLeaderboard.length === 0 ? (
          <p className="text-sm text-gray-400">No assigned conversations yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-gray-400">
              <tr><th className="py-2">Agent</th><th className="py-2">Chats handled</th><th className="py-2">Open</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.agentLeaderboard.map((a) => (
                <tr key={a.userId}><td className="py-2 text-gray-800">{a.name}</td><td className="py-2 text-gray-600">{a.chatsHandled}</td><td className="py-2 text-gray-600">{a.openChats}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
