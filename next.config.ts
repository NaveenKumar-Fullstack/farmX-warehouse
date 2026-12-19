import type {NextConfig} from 'next';

/**
 * The browser calls the backend on this same origin (`/v1/*`), so the refresh cookie and the
 * auth-service Origin check work without CORS. API_UPSTREAM (server only), else
 * NEXT_PUBLIC_API_BASE_URL = the gateway (local http://localhost:3090, live https://api.farmx.medimarg.in).
 * Unset → no proxy. The browser never calls the gateway cross-origin.
 */
const gateway = (process.env.API_UPSTREAM ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

/** Old order screens (mock era) → the live Order Fulfilment screens, so old links and bookmarks never 404. */
const orderScreens: Record<string, string> = {
  atp: 'allocation',
  routing: 'allocation',
  bulk: 'bulk',
  scheduled: 'bulk',
  compliance: 'compliance',
  payments: 'compliance',
  delivered: 'delivered',
  fulfilled: 'delivered',
  exceptions: 'exceptions',
  fefo: 'fefo',
  hold: 'holds',
  processing: 'processing',
  split: 'split',
  dispatched: 'dispatched',
};

const nextConfig: NextConfig = {
  experimental: {optimizePackageImports: ['lucide-react']},
  async redirects() {
    const to = (source: string, destination: string) => ({source, destination, permanent: false});
    return [
      to('/orders', '/fulfilment'),
      ...Object.entries(orderScreens).map(([from, screen]) => to(`/orders/${from}`, `/fulfilment/${screen}`)),
      to('/orders/:id/task', '/fulfilment/tasks?order=:id'),
      to('/orders/:id/allocate', '/fulfilment/allocation?order=:id'),
      to('/orders/dispatched/:id', '/fulfilment/allocation?order=:id'),
      to('/orders/:id', '/fulfilment/allocation?order=:id'),
    ];
  },
  async rewrites() {
    return gateway ? [{source: '/v1/:path*', destination: `${gateway}/v1/:path*`}] : [];
  },
};

export default nextConfig;
