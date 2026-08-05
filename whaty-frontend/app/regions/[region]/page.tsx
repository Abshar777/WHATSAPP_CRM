import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const REGIONS: Record<string, { name: string; currency: string; blurb: string }> = {
  uae: { name: 'UAE', currency: 'AED', blurb: 'Trusted by businesses across Dubai, Abu Dhabi and Sharjah.' },
  'saudi-arabia': { name: 'Saudi Arabia', currency: 'SAR', blurb: 'Arabic-ready WhatsApp CRM for teams across the Kingdom.' },
  india: { name: 'India', currency: 'INR', blurb: 'Scale support and sales on WhatsApp across every state.' },
  uk: { name: 'UK', currency: 'GBP', blurb: 'GDPR-friendly WhatsApp engagement for UK businesses.' },
  usa: { name: 'USA', currency: 'USD', blurb: 'Reach customers on WhatsApp across North America.' },
};

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export async function generateMetadata({ params }: { params: Promise<{ region: string }> }): Promise<Metadata> {
  const { region } = await params;
  const r = REGIONS[region];
  if (!r) return { title: 'Region — Delta Connect' };
  return {
    title: `WhatsApp Business CRM for ${r.name} | Delta Connect`,
    description: `${r.blurb} Official WhatsApp Business API, AI chatbot, team inbox and campaigns for ${r.name}.`,
  };
}

export default async function RegionPage({ params }: { params: Promise<{ region: string }> }) {
  const { region } = await params;
  const r = REGIONS[region];
  if (!r) notFound();

  return (
    <MarketingShell>
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <span className="inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand-dark">{r.name}</span>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-gray-900">
          WhatsApp Business CRM for {r.name}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">{r.blurb}</p>
        <p className="mx-auto mt-3 max-w-2xl text-gray-600">
          Team inbox, AI chatbot, broadcasts, automation and analytics — billed in {r.currency}, on the
          official WhatsApp Business Platform.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark">Start free</Link>
          <Link href="/pricing" className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-50">See pricing</Link>
        </div>
      </section>
    </MarketingShell>
  );
}
