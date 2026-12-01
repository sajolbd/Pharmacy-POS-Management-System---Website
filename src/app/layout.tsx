import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://pharmacookies.vercel.app';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#090E0B' },
    { media: '(prefers-color-scheme: light)', color: '#F4F7F5' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'PharmaCookies Cloud — Multi-Tenant SaaS Pharmacy POS & Management Platform',
    template: '%s | PharmaCookies Cloud',
  },
  description:
    'Modern multi-tenant SaaS Pharmacy POS, automated FEFO batch & expiry management, company-bound wholesale purchasing, prescriptions, bKash/Nagad billing & multi-branch analytics.',
  applicationName: 'PharmaCookies Cloud',
  keywords: [
    'Pharmacy POS',
    'Pharmacy Management System',
    'Multi-Tenant Pharmacy SaaS',
    'FEFO Inventory',
    'Medicine Billing Software',
    'Bangladesh Pharmacy POS',
    'bKash Nagad POS',
    'PharmaCookies',
  ],
  authors: [{ name: 'PharmaCookies Cloud', url: SITE_URL }],
  creator: 'PharmaCookies Cloud',
  publisher: 'PharmaCookies Cloud',
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    shortcut: ['/favicon.svg'],
    apple: [{ url: '/apple-icon', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'PharmaCookies Cloud',
    title: 'PharmaCookies Cloud — Multi-Tenant SaaS Pharmacy POS & Management Platform',
    description:
      'Run every pharmacy branch with effortless precision. Sub-second barcode POS, FEFO expiry protection, company-bound purchases, prescriptions & real-time P&L analytics.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'PharmaCookies Cloud — Multi-Tenant SaaS Pharmacy POS & Management Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PharmaCookies Cloud — Multi-Tenant SaaS Pharmacy POS & ERP',
    description:
      'Sub-second barcode POS, automated FEFO batching, company-bound purchases, prescriptions & multi-branch analytics.',
    images: ['/twitter-image'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('pc-theme');
    document.documentElement.setAttribute('data-theme', t || 'dark');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-bg text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
