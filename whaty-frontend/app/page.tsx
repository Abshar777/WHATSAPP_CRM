import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const features = [
  ['Team Inbox', 'Shared live-chat inbox — assign, label, and reply to WhatsApp conversations as a team.'],
  ['Contacts & CRM', 'Custom attributes, tags, lead stages, import/export, and saved segments.'],
  ['Broadcasts', 'Send approved template campaigns to segments with delivery & read analytics.'],
  ['Chatbot & AI', 'No-code visual flow builder with AI replies and human handoff.'],
  ['Automation & Routing', 'Triggers → actions, auto-assignment, pods, and n8n/webhooks.'],
  ['Catalog & Orders', 'Sell on WhatsApp — product catalog and orders from the chat.'],
];

const integrations = ['Shopify', 'HubSpot', 'Zoho', 'Google Sheets', 'n8n', 'REST API'];

export default function Home() {
  return (
    <MarketingShell>
      {/* Hero */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <span className="inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand-dark">
          Official WhatsApp Business Platform
        </span>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Scale sales & support on <span className="text-brand-dark">WhatsApp</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
          The official WhatsApp Business API with an AI chatbot, team-inbox CRM, lead management,
          campaigns, and automation — built for growing teams in the UAE, KSA, India, UK &amp; USA.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark">
            Start free
          </Link>
          <Link href="/pricing" className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-50">
            See pricing
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="text-center text-2xl font-bold text-gray-900">Everything you need to run WhatsApp</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([title, body]) => (
            <div key={title} className="rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900">{title}</h3>
              <p className="mt-2 text-sm text-gray-600">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 text-center">
          <Link href="/features" className="text-sm font-medium text-brand-dark hover:underline">
            Explore all features →
          </Link>
        </div>
      </section>

      {/* Integrations */}
      <section className="border-y border-gray-100 bg-gray-50 py-16">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <h2 className="text-xl font-semibold text-gray-900">Works with your stack</h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {integrations.map((i) => (
              <span key={i} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700">
                {i}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="text-3xl font-bold text-gray-900">Ready to grow on WhatsApp?</h2>
        <p className="mt-3 text-gray-600">Set up your team inbox in minutes. No credit card required.</p>
        <Link href="/signup" className="mt-6 inline-block rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark">
          Get started free
        </Link>
      </section>
    </MarketingShell>
  );
}
