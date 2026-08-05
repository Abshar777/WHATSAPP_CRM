import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'Features — Delta Connect WhatsApp Business CRM',
  description: 'Team inbox, CRM, broadcasts, chatbot & AI, automation, catalog, analytics, and a public API — everything to run sales & support on WhatsApp.',
};

const groups = [
  {
    title: 'Conversations',
    items: [
      ['Team Inbox', 'Realtime shared inbox with assignment, labels, notes, quick replies and the 24-hour window handled for you.'],
      ['Contacts & CRM', 'Phonebooks/segments, custom fields, tags, lead stages, CSV import/export, opt-in/out.'],
      ['Chatbot & AI Agents', 'Visual flow builder, keyword bots, and Claude-powered AI replies with human handoff.'],
    ],
  },
  {
    title: 'Growth',
    items: [
      ['Broadcasts & Campaigns', 'Template builder, Meta approval, queued sending with rate-limits, and live delivery analytics.'],
      ['Automation & Routing', 'Trigger → action rules, auto-assignment, agent pods, webhooks and n8n.'],
      ['Catalog & Orders', 'WhatsApp commerce — product catalog and orders captured straight from chat.'],
    ],
  },
  {
    title: 'Platform',
    items: [
      ['Analytics', 'Messaging volume, delivery funnel, agent leaderboard, and campaign reporting.'],
      ['Developer API', 'REST API with API keys, plus Shopify / HubSpot / Zoho / Google integrations.'],
      ['WhatsApp Flows & Verticals', 'Interactive Flows, conversational components, protection mode, and a Clinic CRM vertical.'],
    ],
  },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-6xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Features</h1>
        <p className="mt-2 max-w-2xl text-gray-600">One platform for every WhatsApp workflow — from the first message to the closed deal.</p>
        <div className="mt-12 space-y-12">
          {groups.map((g) => (
            <div key={g.title}>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-dark">{g.title}</h2>
              <div className="mt-4 grid gap-6 md:grid-cols-3">
                {g.items.map(([title, body]) => (
                  <div key={title} className="rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900">{title}</h3>
                    <p className="mt-2 text-sm text-gray-600">{body}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
