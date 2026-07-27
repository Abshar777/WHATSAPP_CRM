import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Keep the authenticated app and API out of the index.
      disallow: ['/dashboard', '/inbox', '/contacts', '/settings', '/api/'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
