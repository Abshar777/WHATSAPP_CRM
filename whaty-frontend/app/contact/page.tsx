'use client';

import { useState } from 'react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export default function ContactPage() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Demo: no backend endpoint — surface a success state.
    setSent(true);
  }

  return (
    <MarketingShell>
      <section className="mx-auto max-w-xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Contact sales</h1>
        <p className="mt-2 text-gray-600">Tell us about your team and we&apos;ll get you set up on WhatsApp.</p>

        {sent ? (
          <div className="mt-8 rounded-xl border border-brand bg-brand/5 p-6 text-center">
            <p className="font-medium text-brand-dark">Thanks — we&apos;ll be in touch shortly.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <input required placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <input required type="email" placeholder="Work email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <textarea required rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">
              Send message
            </button>
          </form>
        )}
      </section>
    </MarketingShell>
  );
}
