import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';

/** Scripts only from this site; card images only from Scryfall. */
const contentSecurityPolicy = [
  "default-src 'self'",
  // The framework writes inline boot scripts into its static pages.
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://cards.scryfall.io https://svgs.scryfall.io https://api.scryfall.com https://*.scryfall.com https://*.scryfall.io",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  `connect-src 'self' https://cards.scryfall.io https://api.scryfall.com${dev ? ' ws:' : ''}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Half a year, this host only. Browsers ignore it over plain http.
  { key: 'Strict-Transport-Security', value: 'max-age=15552000' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  allowedDevOrigins: ['192.168.1.22'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/:path*\\.(webp|png|jpg|jpeg|svg|woff2|ico)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
