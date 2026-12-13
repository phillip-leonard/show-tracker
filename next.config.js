const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

// An App Check debug token in a NEXT_PUBLIC_ variable is built into the
// bundle, where anyone can read it and use it against production Firebase.
// It belongs in .env.local only (lib/appCheckClient.js), never in Netlify.
if (process.env.NETLIFY === 'true' && process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN) {
  throw new Error('NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN must not be set in Netlify: it would be public in the bundle.');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  // Lint runs once, as `npm run lint` and the Lint workflow, with
  // eslint.config.js (5.59.12). `next build` would otherwise run Next 14's
  // own lint pass too, which predates flat config, and a lint finding
  // would then block a production deploy.
  eslint: {
    ignoreDuringBuilds: true,
  },
};

module.exports = withBundleAnalyzer(nextConfig);
