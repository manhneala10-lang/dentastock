import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  if (!env.indexable) return { rules: [{ userAgent: '*', disallow: '/' }] }; // staging/dev: chặn toàn bộ
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin/', '/api/', '/preview/', '/*?*utm_'] }],
    sitemap: `${env.siteUrl}/sitemap.xml`,
    host: env.siteUrl,
  };
}
