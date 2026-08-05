import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'Pricing — Delta Connect WhatsApp Business CRM',
  description: 'Simple plans from Free to Ultimate. Add agent seats as you grow. Prices in AED.',
};

// Mirrors lib/plans.ts on the backend.
const plans = [
  { id: 'free', name: 'Free', price: 0, seats: 2, popular: false, features: ['Team inbox', '1 WhatsApp number', 'Basic chatbot', 'Community support'] },
  { id: 'growth', name: 'Growth', price: 1200, seats: 5, popular: true, features: ['Everything in Free', 'Campaigns & broadcasts', 'Automations & routing', 'Analytics', 'Priority support'] },
  { id: 'ultimate', name: 'Ultimate', price: 3000, seats: 10, popular: false, features: ['Everything in Growth', 'AI Agents', 'Unlimited automations', 'API access', 'Dedicated support'] },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Simple, transparent pricing</h1>
          <p className="mt-2 text-gray-600">Start free. Add agent seats at AED 199/seat as your team grows.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className={`flex flex-col rounded-2xl border bg-white p-6 ${p.popular ? 'border-brand ring-1 ring-brand' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">{p.name}</h2>
                {p.popular && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand-dark">Most popular</span>}
              </div>
              <div className="mt-3 text-3xl font-bold text-gray-900">
                AED {p.price.toLocaleString()}
                <span className="text-sm font-normal text-gray-400">/mo</span>
              </div>
              <div className="mt-1 text-xs text-gray-500">Includes {p.seats} agent seats</div>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-gray-600">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-brand">✓</span>{f}</li>
                ))}
              </ul>
              <Link href="/signup" className={`mt-6 rounded-lg py-2.5 text-center text-sm font-medium ${p.popular ? 'bg-brand text-white hover:bg-brand-dark' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
                {p.price === 0 ? 'Start free' : `Choose ${p.name}`}
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-gray-400">
          WhatsApp conversation charges are billed by Meta and passed through at cost.
        </p>
      </section>
    </MarketingShell>
  );
}
