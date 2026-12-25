import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.1.22'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
