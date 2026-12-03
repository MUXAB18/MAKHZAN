import type { NextConfig } from 'next';
import path from 'node:path';

// Where the admin app runs (it is served under /admin on the same domain).
const adminOrigin = process.env.ADMIN_APP_URL ?? 'http://localhost:3001';

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: '/admin', destination: `${adminOrigin}/admin` },
      { source: '/admin/:path*', destination: `${adminOrigin}/admin/:path*` },
    ];
  },
  // Workspace packages live outside this app; point Turbopack at the monorepo root.
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
