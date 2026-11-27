import type { Metadata } from 'next';
import type { ContentType } from '@prisma/client';
import { notFound } from 'next/navigation';
import { getLiveByPath, type LiveContent } from './content';
import { buildMetadata } from './seo/meta';
import { plainText } from './sanitize';

export async function liveOr404(path: string, types: ContentType[]): Promise<LiveContent> {
  const c = await getLiveByPath(path);
  if (!c || !types.includes(c.type)) notFound();
  return c;
}

export function contentMetadata(c: LiveContent | null): Metadata {
  if (!c) return { title: 'Không tìm thấy trang', robots: { index: false } };
  return buildMetadata({
    title: c.seoTitle || c.title,
    description: c.metaDescription || c.excerpt || plainText(c.body, 160),
    path: c.path,
    canonical: c.canonical,
    image: c.ogImage || c.featuredImage,
    noindex: c.noindex,
    type: c.type === 'POST' ? 'article' : 'website',
    publishedTime: c.publishedAt,
    modifiedTime: c.updatedAt,
  });
}

export const pageNum = (v: string | string[] | undefined) => Math.max(1, Math.min(500, parseInt(String(v ?? '1'), 10) || 1));
