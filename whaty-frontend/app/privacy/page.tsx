import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = {
  title: 'Privacy Policy — Delta Connect',
  description:
    'How Delta Connect, a WhatsApp Business CRM, collects, uses, shares, retains, and deletes personal data, including data from the WhatsApp Business Platform.',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-gray-600">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-gray-400">Delta Connect · Last updated: August 2026</p>

        <p className="mt-6 text-sm leading-relaxed text-gray-600">
          Delta Digital Academy (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) operates <strong>Delta Connect</strong>, a
          WhatsApp Business messaging and CRM platform (the &ldquo;Service&rdquo;) built on the official WhatsApp
          Business Platform provided by Meta Platforms, Inc. (&ldquo;Meta&rdquo;). This Privacy Policy explains what
          personal data we collect, how we use and share it, how long we keep it, and the rights and choices you have.
          It applies to the businesses that use Delta Connect and to the end-customers those businesses communicate with
          through it. By accessing or using the Service, you agree to this Policy. If you do not agree, please do not
          use the Service.
        </p>

        <Section title="1. Who this Policy covers">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Customers (businesses)</strong> — organizations and their team members (Admins, Managers, Agents) who use Delta Connect.</li>
            <li><strong>End-customers (contacts)</strong> — people who message, or are messaged by, a business through WhatsApp using Delta Connect.</li>
          </ul>
        </Section>

        <Section title="2. Information we collect">
          <p><strong>From the business and its users:</strong> name, work email, hashed password, organization name and role; and the WhatsApp Business Account (WABA) connection data obtained through Meta — WhatsApp Business Account ID, phone number ID, display phone number, verified name, quality rating, and the access tokens used to send and receive messages on the business&rsquo;s behalf. We also store content the business creates: message templates, campaigns, chatbot flows, notes, and settings.</p>
          <p><strong>From end-customers (through the WhatsApp Business Platform):</strong> phone number (WhatsApp ID) and WhatsApp profile name; the content and media of messages exchanged with the business (text, images, documents, voice, orders) and their delivery/read status; and contact attributes the business adds (tags, lead stage, custom fields) and opt-in/opt-out status.</p>
          <p><strong>Automatically:</strong> limited technical and usage data needed to operate the Service (timestamps, message IDs, error logs).</p>
          <p>We do <strong>not</strong> collect or store payment card numbers within the Service. Subscription billing is handled by our payment processor, and WhatsApp conversation charges are billed by Meta.</p>
        </Section>

        <Section title="3. How we use information">
          <ul className="list-disc space-y-1 pl-5">
            <li>Provide the Service — a shared team inbox, contacts/CRM, campaigns, chatbots, automation, and analytics.</li>
            <li>Send and receive WhatsApp messages that the business composes or automates, via the official WhatsApp Business Platform.</li>
            <li>Manage the business&rsquo;s own WhatsApp assets on their instruction (read phone numbers, create and sync message templates, subscribe to webhooks).</li>
            <li>Secure the Service, prevent abuse and spam, provide support, and comply with law and Meta&rsquo;s policies.</li>
          </ul>
          <p>We only help businesses message end-customers who have provided valid opt-in. A customer can opt out at any time by replying <strong>STOP</strong> or <strong>UNSUBSCRIBE</strong>, which the Service honors automatically, and opted-out contacts are excluded from future campaigns. We enforce the WhatsApp <strong>24-hour customer service window</strong> — outside it, only approved template messages are sent.</p>
        </Section>

        <Section title="4. Data obtained through Meta and WhatsApp">
          <p>
            Data we access through the WhatsApp Business Platform and Meta APIs — including the
            <code className="mx-1 rounded bg-gray-100 px-1">whatsapp_business_messaging</code> and
            <code className="mx-1 rounded bg-gray-100 px-1">whatsapp_business_management</code> permissions — is used
            solely to provide the Service to the connected business, in accordance with the <strong>Meta Platform
            Terms</strong>, the <strong>WhatsApp Business Terms</strong>, and the <strong>WhatsApp Messaging Policy</strong>.
            We do not use this data for advertising, and we do not sell it.
          </p>
        </Section>

        <Section title="5. How we share information">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>With Meta / WhatsApp</strong> — to deliver and receive messages and manage the business&rsquo;s WABA.</li>
            <li><strong>With service providers</strong> — infrastructure (database, hosting, message queue) that process data on our behalf under confidentiality obligations.</li>
            <li><strong>With the business</strong> — conversations and contact data belong to the business that runs the chat; its authorized team members can view them.</li>
            <li><strong>Legal</strong> — where required by law or to protect rights, safety, and the integrity of the Service.</li>
          </ul>
          <p>We <strong>do not sell, rent, or lease</strong> personal data to third parties.</p>
        </Section>

        <Section title="6. Data retention">
          <p>We keep data for as long as the business&rsquo;s account is active and as needed to provide the Service. When an account is closed, or on a valid deletion request, we delete or anonymize the associated personal data within a reasonable period, except where retention is required by law.</p>
        </Section>

        <Section title="7. Your rights and choices">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Access &amp; export</strong> — businesses can view and export their contacts and data in the Service.</li>
            <li><strong>Correction &amp; deletion</strong> — businesses can edit or delete contacts, disconnect their WhatsApp number, or request full account deletion.</li>
            <li><strong>Opt-out</strong> — end-customers can reply STOP to stop receiving messages.</li>
            <li>
              <strong>Data deletion request</strong> — see our instructions and status page at{' '}
              <a href="/data-deletion" className="text-brand-dark underline">/data-deletion</a>. If you remove our app
              from your Facebook settings, Facebook notifies us and we process the deletion, providing a confirmation
              code you can use to check the status.
            </li>
            <li>Depending on your location (for example, the EU/UK under GDPR), you may have additional rights; contact us to exercise them.</li>
          </ul>
        </Section>

        <Section title="8. Security">
          <p>Access is scoped by role (Admin / Manager / Agent) and isolated per organization. Passwords are hashed, session tokens rotate, API keys can be revoked at any time, webhook payloads are signature-verified, and access to WhatsApp assets is limited to the connecting business. No method of transmission or storage is completely secure, but we apply commercially reasonable safeguards.</p>
        </Section>

        <Section title="9. Children">
          <p>The Service is intended for businesses and is not directed to children under 16. We do not knowingly collect personal data from children.</p>
        </Section>

        <Section title="10. Changes to this Policy">
          <p>We may update this Policy from time to time. Material changes will be posted here with a new &ldquo;Last updated&rdquo; date and, where appropriate, notified in-app. Continued use of the Service after changes take effect constitutes acceptance.</p>
        </Section>

        <Section title="11. Governing law and contact">
          <p>This Policy is governed by the laws of the <strong>United Arab Emirates</strong>. For privacy questions or to exercise your rights, contact us at <strong>privacy@deltadigitalacademy.com</strong>.</p>
        </Section>
      </article>
    </MarketingShell>
  );
}
