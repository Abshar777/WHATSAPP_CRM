'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [teamError, setTeamError] = useState('');

  useEffect(() => {
    // Proves RBAC: only admin/manager can load the team list.
    api<TeamMember[]>('/users/team')
      .then(setTeam)
      .catch((e) => setTeamError(e.message));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Welcome, {user?.name}</h1>
        <p className="text-sm text-gray-500">
          Workspace <strong>{user?.organization.name}</strong> · plan {user?.organization.plan}
        </p>
      </div>

      {/* Placeholder KPI cards — wired to real metrics in Phase 8 */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Conversations', '—'],
          ['Contacts', '—'],
          ['Messages today', '—'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="text-sm text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Your team</h2>
        {teamError ? (
          <p className="mt-2 text-sm text-red-500">
            {teamError} (agents can’t view the team — that’s RBAC working)
          </p>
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
