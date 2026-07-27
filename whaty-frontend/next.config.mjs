/** @type {import('next').NextConfig} */
<<<<<<< HEAD
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
=======
const BACKEND = process.env.BACKEND_ORIGIN ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  // Proxy /api to the backend so the browser only ever talks to this origin.
  // This lets the app run over https (for Meta Embedded Signup) without
  // mixed-content errors, and removes the need for CORS in the browser.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND}/api/:path*` }];
>>>>>>> ace18ee70b8f98f20089b385599c798b008f6e69
  },
};

export default nextConfig;
