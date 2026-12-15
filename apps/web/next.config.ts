import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@nclms/ui', '@nclms/contracts', '@nclms/types', '@nclms/validation'],
};

export default nextConfig;
