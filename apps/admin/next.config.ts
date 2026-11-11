import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // Workspace packages live outside this app; point Turbopack at the monorepo root.
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
