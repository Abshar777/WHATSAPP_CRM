import Link from 'next/link';

const NAV = [
  ['Features', '/features'],
  ['Pricing', '/pricing'],
  ['About', '/about'],
  ['Contact', '/contact'],
];

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-gray-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-bold text-brand-teal">
            Delta Connect
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-gray-600 md:flex">
            {NAV.map(([label, href]) => (
              <Link key={href} href={href} className="hover:text-gray-900">
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/login" className="text-gray-600 hover:text-gray-900">
              Log in
            </Link>
            <Link href="/signup" className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-gray-100 bg-gray-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <div className="text-lg font-bold text-brand-teal">Delta Connect</div>
            <p className="mt-2 text-sm text-gray-500">WhatsApp Business API CRM, AI chatbot & automation platform.</p>
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">Product</div>
            <ul className="mt-3 space-y-2 text-sm text-gray-500">
              <li><Link href="/features" className="hover:text-gray-900">Features</Link></li>
              <li><Link href="/pricing" className="hover:text-gray-900">Pricing</Link></li>
              <li><Link href="/signup" className="hover:text-gray-900">Start free</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">Regions</div>
            <ul className="mt-3 space-y-2 text-sm text-gray-500">
              <li><Link href="/regions/uae" className="hover:text-gray-900">UAE</Link></li>
              <li><Link href="/regions/saudi-arabia" className="hover:text-gray-900">Saudi Arabia</Link></li>
              <li><Link href="/regions/india" className="hover:text-gray-900">India</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">Legal</div>
            <ul className="mt-3 space-y-2 text-sm text-gray-500">
              <li><Link href="/privacy" className="hover:text-gray-900">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-gray-900">Terms of Service</Link></li>
              <li><Link href="/data-deletion" className="hover:text-gray-900">Data Deletion</Link></li>
              <li><Link href="/comparisons/wati" className="hover:text-gray-900">vs WATI</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-100 py-6 text-center text-xs text-gray-400">
          © 2026 Delta Connect. Built on the official WhatsApp Business Platform.
        </div>
      </footer>
    </div>
  );
}
