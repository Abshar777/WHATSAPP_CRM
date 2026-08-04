/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const BACKEND = process.env.BACKEND_ORIGIN ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Security headers on every response.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Proxy /api to the backend so the browser only ever talks to this origin.
  // Lets the app run over https (for Meta Embedded Signup) without mixed-content
  // errors, and removes the need for CORS in the browser.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND}/api/:path*` }];
  },
};

export default nextConfig;
