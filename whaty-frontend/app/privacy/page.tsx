import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'Privacy & Data — Whaty',
  description: 'How Whaty handles personal data, WhatsApp opt-in/opt-out, and GDPR requests.',
};

export default function PrivacyPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Privacy &amp; data</h1>
        <div className="mt-6 space-y-4 text-sm text-gray-600">
          <p><strong>Opt-in &amp; opt-out.</strong> Contacts control their consent. Replying STOP or UNSUBSCRIBE opts a contact out immediately; broadcasts automatically skip opted-out contacts.</p>
          <p><strong>Data you control.</strong> Your organization&apos;s data is isolated per tenant. You can export contacts at any time and request deletion.</p>
          <p><strong>GDPR.</strong> We support data access, export, and erasure requests. Contact us to action a request for any of your contacts.</p>
          <p><strong>Security.</strong> Access is scoped by role (admin/manager/agent), API keys can be revoked at any time, and access tokens rotate.</p>
          <p className="text-xs text-gray-400">This page is a summary for the demo build and is not a legal document.</p>
        </div>
      </section>
    </MarketingShell>
  );
}
