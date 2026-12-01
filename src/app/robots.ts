import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/register'],
        disallow: ['/dashboard/', '/admin/', '/onboarding/'],
      },
    ],
    sitemap: 'https://pharmacookies.vercel.app/sitemap.xml',
  };
}
