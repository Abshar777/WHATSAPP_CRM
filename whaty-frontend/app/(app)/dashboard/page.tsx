'use client';

import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Overview {
  totals: {
    contacts: number;
    conversations: number;
    openConversations: number;
    messagesSent: number;
    messagesReceived: number;
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [teamError, setTeamError] = useState('');
  const [overview, setOverview] = useState<Overview | null>(null);

  useEffect(() => {
    // Real KPIs from the analytics overview (Phase 8).
    api<Overview>('/analytics/overview').then(setOverview).catch(() => setOverview(null));

    // Team list — only ADMIN/MANAGER can load it (RBAC).
    api<TeamMember[]>('/users/team')
      .then((t) => {
        setTeam(t);
        setTeamError('');
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 403) {
          setTeamError('Only admins and managers can view the team.');
        } else if (e instanceof ApiError && e.status === 401) {
          setTeamError('Your session expired — please log out and log back in.');
        } else {
          setTeamError(e instanceof Error ? e.message : 'Could not load team.');
        }
      });
  }, []);

  const t = overview?.totals;
  const kpis: [string, string | number][] = [
    ['Conversations', t ? t.conversations : '—'],
    ['Contacts', t ? t.contacts : '—'],
    ['Messages (30d)', t ? t.messagesSent + t.messagesReceived : '—'],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Welcome, {user?.name}</h1>
        <p className="text-sm text-gray-500">
          Workspace <strong>{user?.organization.name}</strong> · plan {user?.organization.plan}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {kpis.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="text-sm text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">
              {typeof value === 'number' ? value.toLocaleString() : value}
            </div>
          </div>
        ))}
      </div>

      {overview && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['Open conversations', overview.totals.openConversations],
            ['Messages sent', overview.totals.messagesSent],
            ['Messages received', overview.totals.messagesReceived],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="text-sm text-gray-500">{label}</div>
              <div className="mt-1 text-2xl font-semibold text-gray-900">{(value as number).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Your team</h2>
        {teamError ? (
          <p className="mt-2 text-sm text-gray-500">{teamError}</p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-100">
            {team.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-gray-800">
                  {m.name} <span className="text-gray-400">· {m.email}</span>
                </span>
                <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{m.role}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
