import type { NextConfig } from 'next';

function normalizeBackendOrigin(raw?: string): string {
  const cleaned = (raw || 'https://pharmacookies-backend.vercel.app')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api\/v1$/i, '');
  return cleaned || 'https://pharmacookies-backend.vercel.app';
}

const BACKEND_ORIGIN = normalizeBackendOrigin(
  process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL
);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${BACKEND_ORIGIN}/api/v1/:path*`,
      },
      {
        source: '/api/health',
        destination: `${BACKEND_ORIGIN}/api/health`,
      },
    ];
  },
  webpack: (config, { dev }) => {
    // Prevent EINVAL filesystem cache errors on NTFS/FUSE mounted volumes during dev
    if (dev) {
      config.cache = { type: 'memory' };
    }
    return config;
  },
};

export default nextConfig;
