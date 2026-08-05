import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const COMPETITORS: Record<string, { name: string }> = {
  wati: { name: 'WATI' },
  interakt: { name: 'Interakt' },
  aisensy: { name: 'AiSensy' },
  hubspot: { name: 'HubSpot WhatsApp' },
};

const ROWS: [string, boolean, boolean][] = [
  // [feature, whaty, competitor]
  ['Team inbox', true, true],
  ['Visual chatbot builder', true, true],
  ['AI agents (LLM replies)', true, false],
  ['Auto-assignment & pods', true, false],
  ['E-commerce catalog & orders', true, false],
  ['Clinic / vertical CRM', true, false],
  ['Public REST API + keys', true, true],
  ['Transparent AED pricing', true, false],
];

export function generateStaticParams() {
  return Object.keys(COMPETITORS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = COMPETITORS[slug];
  if (!c) return { title: 'Compare — Delta Connect' };
  return {
    title: `Delta Connect vs ${c.name} | WhatsApp CRM comparison`,
    description: `See how Delta Connect compares to ${c.name} for WhatsApp Business API, AI chatbots, campaigns and automation.`,
  };
}

export default async function ComparisonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = COMPETITORS[slug];
  if (!c) notFound();

  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Delta Connect vs {c.name}</h1>
        <p className="mt-2 text-gray-600">A quick, honest feature comparison for teams choosing a WhatsApp CRM.</p>

        <div className="mt-8 overflow-hidden rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="p-3">Feature</th>
                <th className="p-3 text-center">Delta Connect</th>
                <th className="p-3 text-center">{c.name}</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([feature, a, b]) => (
                <tr key={feature} className="border-t border-gray-100">
                  <td className="p-3 text-gray-800">{feature}</td>
                  <td className="p-3 text-center">{a ? <span className="text-brand">✓</span> : <span className="text-gray-300">—</span>}</td>
                  <td className="p-3 text-center">{b ? <span className="text-green-600">✓</span> : <span className="text-gray-300">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 text-center">
          <Link href="/signup" className="rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark">Try Delta Connect free</Link>
        </div>
      </section>
    </MarketingShell>
  );
}
