import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PharmaCookies Cloud — Pharmacy POS & Management SaaS',
    short_name: 'PharmaCookies',
    description:
      'Multi-tenant SaaS Pharmacy POS, FEFO batch inventory, company-bound purchasing, prescriptions & branch analytics.',
    start_url: '/',
    display: 'standalone',
    background_color: '#090E0B',
    theme_color: '#0E8F5B',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
