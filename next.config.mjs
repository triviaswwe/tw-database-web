/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production';

const publicCspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https://ljejfdquofuxccca.public.blob.vercel-storage.com https://flagcdn.com https://*.elfsight.com https://*.elfsightcdn.com https://*.cdninstagram.com https://*.fbcdn.net",
  "font-src 'self' data: https://*.elfsight.com https://*.elfsightcdn.com https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://*.elfsight.com https://*.elfsightcdn.com https://fonts.googleapis.com",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://static.elfsight.com https://*.elfsight.com https://*.elfsightcdn.com https://va.vercel-scripts.com`,
  "connect-src 'self' https://*.elfsight.com https://*.elfsightcdn.com https://vitals.vercel-insights.com https://va.vercel-scripts.com https://ljejfdquofuxccca.public.blob.vercel-storage.com https://flagcdn.com",
  "frame-src 'self' https://*.elfsight.com",
].join('; ');

// Isolate admin results view from third-party widget scripts/frames (Elfsight)
const adminCspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "frame-src 'none'",
  "img-src 'self' data: blob: https://ljejfdquofuxccca.public.blob.vercel-storage.com https://flagcdn.com",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com`,
  "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com https://ljejfdquofuxccca.public.blob.vercel-storage.com https://flagcdn.com",
].join('; ');

const nextConfig = {
  poweredByHeader: false,
  images: {
    formats: ['image/webp'],
    qualities: [75],
    minimumCacheTTL: 2678400, // 31 days
    imageSizes: [64, 128, 256],
    deviceSizes: [640, 1080],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ljejfdquofuxccca.public.blob.vercel-storage.com',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/records/general',
        has: [{ type: 'query', key: 'year', value: '(?<year>\\d{4})' }],
        destination: '/records/general/:year',
        permanent: false,
      },
      {
        source: '/records/:legacy(wrestler|interpreter)',
        destination: '/records/general',
        permanent: false,
      },
      {
        source: '/records/special-matches',
        destination: '/records/special-matches/royal-rumble',
        permanent: false,
      },
      {
        source: '/records/:sub(royal-rumble|elimination-chamber)',
        destination: '/records/special-matches/:sub',
        permanent: false,
      },
      {
        source: '/records/:section(general|slammy-awards|distinctions)/:legacy(wrestler|interpreter)',
        destination: '/records/:section',
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: publicCspDirectives },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/slammys-2026/resultados',
        headers: [
          { key: 'Content-Security-Policy', value: adminCspDirectives },
        ],
      },
    ];
  },
};

export default nextConfig;
