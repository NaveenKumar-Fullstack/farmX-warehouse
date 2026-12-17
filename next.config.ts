import type {NextConfig} from 'next';

/**
 * The browser calls the backend on this same origin (`/v1/*`), so the refresh cookie and the
 * auth-service Origin check work without CORS. API_UPSTREAM (server only), else
 * NEXT_PUBLIC_API_BASE_URL = the gateway (local http://localhost:3090, live https://api.farmx.medimarg.in).
 * Unset → no proxy. The browser never calls the gateway cross-origin.
 */
const gateway = (process.env.API_UPSTREAM ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  experimental: {optimizePackageImports: ['lucide-react']},
  async rewrites() {
    return gateway ? [{source: '/v1/:path*', destination: `${gateway}/v1/:path*`}] : [];
  },
};

export default nextConfig;
