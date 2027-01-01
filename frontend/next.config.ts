import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Stop Next.js from writing extra files into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        // The Content-Security-Policy is in src/proxy.ts, because it is different for every page view.
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // The website uses none of these, so nothing on a page may ask for them.
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' },
          // Browsers ignore this on http://localhost.
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // For staging, so test pages never show up on Google.
          ...(process.env.HIDE_FROM_SEARCH === 'true'
            ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
