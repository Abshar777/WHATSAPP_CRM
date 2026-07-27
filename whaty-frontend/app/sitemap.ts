import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

const REGIONS = ['uae', 'saudi-arabia', 'india', 'uk', 'usa'];
const COMPARISONS = ['wati', 'interakt', 'aisensy', 'hubspot'];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = ['', '/features', '/pricing', '/about', '/contact', '/privacy'];
  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${BASE}${p}`,
    changeFrequency: 'weekly',
    priority: p === '' ? 1 : 0.7,
  }));
  for (const r of REGIONS) entries.push({ url: `${BASE}/regions/${r}`, changeFrequency: 'monthly', priority: 0.6 });
  for (const c of COMPARISONS) entries.push({ url: `${BASE}/comparisons/${c}`, changeFrequency: 'monthly', priority: 0.6 });
  return entries;
}
