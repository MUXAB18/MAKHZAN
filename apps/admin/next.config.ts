import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // The admin console is served at <domain>/admin (the public web app proxies /admin/* to this app).
  basePath: '/admin',
  // Workspace packages live outside this app; point Turbopack at the monorepo root.
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
