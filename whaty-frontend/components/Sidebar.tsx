'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Full module list from the build plan. Phases 0-8 are live.
const NAV = [
  { href: '/dashboard', label: 'Dashboard', ready: true },
  { href: '/meta-setup', label: 'Meta Setup', ready: true },
  { href: '/inbox', label: 'Team Inbox', ready: true },
  { href: '/contacts', label: 'Contacts / CRM', ready: true },
  { href: '/campaigns', label: 'Campaigns', ready: true },
  { href: '/templates', label: 'Templates', ready: true },
  { href: '/automations', label: 'Chatbot & Flows', ready: true },
  { href: '/catalog', label: 'Catalog & Orders', ready: true },
  { href: '/whatsapp-flows', label: 'WhatsApp Flows', ready: true },
  { href: '/clinic', label: 'Clinic CRM', ready: true },
  { href: '/automation-rules', label: 'Automation Rules', ready: true },
  { href: '/agents', label: 'Agents & Routing', ready: true },
  { href: '/analytics', label: 'Analytics', ready: true },
  { href: '/integrations', label: 'Integrations', ready: true },
  { href: '/api-access', label: 'API Access', ready: true },
  { href: '/billing', label: 'Billing', ready: true },
  { href: '/settings', label: 'Settings', ready: true },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="px-5 py-5 text-xl font-bold text-brand-teal">Delta Connect</div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.ready ? item.href : '#'}
              aria-disabled={!item.ready}
              className={[
                'flex items-center justify-between rounded-lg px-3 py-2 text-sm',
                active ? 'bg-brand/10 font-medium text-brand-dark' : 'text-gray-600 hover:bg-gray-50',
                item.ready ? '' : 'cursor-not-allowed opacity-50',
              ].join(' ')}
            >
              {item.label}
              {!item.ready && <span className="text-[10px] uppercase text-gray-400">soon</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
