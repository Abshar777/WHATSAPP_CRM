import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'Terms of Service — Delta Connect',
  description: 'The terms governing use of the Delta Connect WhatsApp Business CRM platform.',
};

export default function TermsPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Terms of Service</h1>
        <p className="mt-2 text-sm text-gray-400">Last updated: August 2026</p>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-gray-600">
          <p><strong>1. Service.</strong> Delta Connect provides a WhatsApp Business API CRM — a team inbox, contacts, campaigns, chatbots, and automation — built on the official WhatsApp Business Platform. By creating an account you agree to these terms.</p>
          <p><strong>2. WhatsApp &amp; Meta policies.</strong> Your use of WhatsApp messaging through Delta Connect is also subject to Meta’s WhatsApp Business Terms, Messaging Policy, and Commerce Policy. You are responsible for obtaining valid opt-in from your contacts and for the content you send.</p>
          <p><strong>3. Acceptable use.</strong> You must not use Delta Connect to send spam, unlawful, or misleading messages, or to violate any applicable law or the rights of others. We may suspend accounts that breach these terms or Meta’s policies.</p>
          <p><strong>4. Your data.</strong> You retain ownership of your contacts, messages, and content. We process it to provide the service. See our <a href="/privacy" className="text-brand-dark underline">Privacy Policy</a> and <a href="/data-deletion" className="text-brand-dark underline">Data Deletion</a> page.</p>
          <p><strong>5. Billing.</strong> Paid plans and add-on seats are billed per the pricing shown in-app. WhatsApp conversation charges set by Meta are passed through.</p>
          <p><strong>6. Availability &amp; liability.</strong> The service is provided “as is.” To the extent permitted by law, Delta Connect is not liable for indirect or consequential damages, or for message delivery failures caused by Meta or carriers.</p>
          <p><strong>7. Changes.</strong> We may update these terms; material changes will be notified in-app. Continued use constitutes acceptance.</p>
          <p><strong>8. Contact.</strong> Questions about these terms: use the <a href="/contact" className="text-brand-dark underline">contact page</a>.</p>
          <p className="text-xs text-gray-400">This is a template for the demo build and is not legal advice; have counsel review before production use.</p>
        </div>
      </section>
    </MarketingShell>
  );
}
