import Link from 'next/link';

const features = [
  ['Team Inbox', 'Shared live-chat inbox — assign, label, and reply to WhatsApp conversations as a team.'],
  ['Contacts & CRM', 'Custom attributes, tags, lead stages, import/export, and saved segments.'],
  ['Broadcasts', 'Send approved template campaigns to segments with delivery & read analytics.'],
  ['Chatbot & Flows', 'No-code visual flow builder with AI replies and human handoff.'],
  ['Automation', 'Triggers → actions, auto-assignment, webhooks, and n8n integrations.'],
  ['Analytics', 'Messaging metrics, agent performance, and campaign reporting.'],
];

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-xl font-bold text-brand-teal">Whaty</span>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/login" className="text-gray-600 hover:text-gray-900">
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
          >
            Get started
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Scale sales & support on <span className="text-brand-dark">WhatsApp</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
          The official WhatsApp Business API with an AI chatbot, team-inbox CRM, lead management,
          and automation — built for growing teams.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/signup"
            className="rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark"
          >
            Start free
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-50"
          >
            Log in
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([title, body]) => (
            <div key={title} className="rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900">{title}</h3>
              <p className="mt-2 text-sm text-gray-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-400">
        Whaty · WhatsApp Business CRM · scaffold
      </footer>
    </main>
  );
}
