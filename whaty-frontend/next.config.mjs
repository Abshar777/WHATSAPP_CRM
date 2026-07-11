/** @type {import('next').NextConfig} */
const BACKEND = process.env.BACKEND_ORIGIN ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  // Proxy /api to the backend so the browser only ever talks to this origin.
  // This lets the app run over https (for Meta Embedded Signup) without
  // mixed-content errors, and removes the need for CORS in the browser.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND}/api/:path*` }];
  },
};

export default nextConfig;
