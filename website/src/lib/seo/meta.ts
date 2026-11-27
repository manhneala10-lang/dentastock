import type { Metadata } from 'next';
import { env } from '../env';
import { abs } from './jsonld';

export function buildMetadata(p: {
  title: string; description?: string | null; path: string; image?: string | null; canonical?: string | null; noindex?: boolean; type?: 'website' | 'article';
  publishedTime?: Date | null; modifiedTime?: Date | null;
}): Metadata {
  const canonical = p.canonical ? abs(p.canonical) : abs(p.path);
  const index = env.indexable && !p.noindex;
  const image = abs(p.image || '/images/og-default.jpg');
  return {
    title: p.title,
    description: p.description ?? undefined,
    alternates: { canonical },
    robots: index ? { index: true, follow: true } : { index: false, follow: env.indexable },
    openGraph: {
      title: p.title,
      description: p.description ?? undefined,
      url: canonical,
      siteName: 'Nha khoa Đức Hậu',
      locale: 'vi_VN',
      type: p.type ?? 'website',
      images: [{ url: image }],
      ...(p.publishedTime ? { publishedTime: p.publishedTime.toISOString() } : {}),
      ...(p.modifiedTime ? { modifiedTime: p.modifiedTime.toISOString() } : {}),
    },
    twitter: { card: 'summary_large_image', title: p.title, description: p.description ?? undefined, images: [image] },
  };
}
