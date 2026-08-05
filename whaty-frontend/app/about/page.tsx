import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'About — Delta Connect',
  description: 'Delta Connect helps businesses scale sales and support on WhatsApp with the official Business API.',
};

export default function AboutPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">About Delta Connect</h1>
        <div className="mt-6 space-y-4 text-gray-600">
          <p>
            Delta Connect is a WhatsApp Business API operations platform. We give sales and support teams a shared
            inbox, a CRM, campaign tools, an AI chatbot, and automation — all on the channel their customers
            already use every day.
          </p>
          <p>
            Built on the official WhatsApp Business Platform, Delta Connect is designed for growing businesses across
            the UAE, Saudi Arabia, India, the UK, and the USA — with native integrations for Shopify, HubSpot,
            Zoho, and 250+ apps.
          </p>
          <p>Our mission is simple: make every business one message away from its customers.</p>
        </div>
      </section>
    </MarketingShell>
  );
}
