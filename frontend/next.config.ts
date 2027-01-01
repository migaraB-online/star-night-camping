import type { NextConfig } from 'next';

// Scripts are not limited here: Next.js and the theme script put code in the page itself.
const contentSecurityPolicy = [
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Stop Next.js from writing extra files into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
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
