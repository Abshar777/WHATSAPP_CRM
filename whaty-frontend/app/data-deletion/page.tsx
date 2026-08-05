'use client';

import { useEffect, useState } from 'react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

interface Status {
  status: string;
  requestedAt?: string;
  completedAt?: string | null;
}

export default function DataDeletionPage() {
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('code');
    if (!c) return;
    setCode(c);
    setLoading(true);
    fetch(`${API}/fb/data-deletion/${encodeURIComponent(c)}`)
      .then((r) => (r.ok ? r.json() : { status: 'not_found' }))
      .then(setStatus)
      .catch(() => setStatus({ status: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Data Deletion</h1>

        {code ? (
          <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6">
            <div className="text-xs uppercase text-gray-400">Request</div>
            <div className="mt-1 font-mono text-sm text-gray-700">{code}</div>
            <div className="mt-4">
              {loading ? (
                <p className="text-sm text-gray-400">Checking status…</p>
              ) : status?.status === 'completed' ? (
                <p className="text-sm font-medium text-green-700">✓ Your data deletion request has been completed.</p>
              ) : status?.status === 'received' ? (
                <p className="text-sm font-medium text-brand-dark">Your request was received and is being processed.</p>
              ) : status?.status === 'not_found' ? (
                <p className="text-sm text-red-600">No request found for this code.</p>
              ) : (
                <p className="text-sm text-red-600">Could not check the status. Please try again later.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-gray-600">
            <p>You can request deletion of the data associated with your account at any time:</p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <strong>Remove the app from Facebook.</strong> Go to your Facebook <em>Settings &amp; privacy → Settings →
                Apps and Websites</em>, find <strong>Delta Connect</strong>, and remove it. Facebook will send us a deletion
                request automatically and you’ll be shown a confirmation code and this status page.
              </li>
              <li>
                <strong>Or ask us directly.</strong> If you’re a Delta Connect customer, an admin can delete contacts and export
                data from <em>Contacts</em>, or disconnect the WhatsApp number in <em>Meta Setup</em>. You can also reach us
                via the <a href="/contact" className="text-brand-dark underline">contact page</a> and we will action the
                request.
              </li>
            </ol>
            <p>
              We store your organization’s business and WhatsApp account data (contacts, conversations, templates). We do
              not retain your personal Facebook profile. See our <a href="/privacy" className="text-brand-dark underline">Privacy Policy</a> for details.
            </p>
          </div>
        )}
      </section>
    </MarketingShell>
  );
}
