import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db';
import { env } from '@/lib/env';
import { publishDue } from '@/lib/content';

export const revalidate = 3600;

const STATIC = ['/', '/gioi-thieu/', '/dich-vu/', '/bac-si/', '/cong-nghe/', '/ca-dieu-tri/', '/bang-gia/', '/tin-tuc/', '/hoi-dap-chuyen-gia/', '/lien-he/', '/dat-lich-kham/', '/kiem-tra-bao-hanh/'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await publishDue();
  const [contents, cats] = await Promise.all([
    prisma.content.findMany({ where: { livePath: { not: null } }, select: { livePath: true, live: true, liveAt: true } }),
    prisma.category.findMany({ select: { slug: true } }),
  ]);
  const u = (p: string) => `${env.siteUrl}${p}`;
  const staticSet = new Set(STATIC);
  const items: MetadataRoute.Sitemap = STATIC.map((p) => ({ url: u(p), changeFrequency: p === '/' ? 'weekly' : 'monthly', priority: p === '/' ? 1 : 0.7 }));
  for (const c of contents) {
    const s = c.live as { noindex?: boolean; canonical?: string | null; type?: string };
    if (!c.livePath || s?.noindex || staticSet.has(c.livePath)) continue;
    if (s?.canonical && s.canonical !== c.livePath && s.canonical !== u(c.livePath)) continue; // chỉ đưa URL chuẩn
    items.push({ url: u(c.livePath), lastModified: c.liveAt ?? undefined, priority: s?.type === 'SERVICE' ? 0.8 : 0.6 });
  }
  for (const c of cats) items.push({ url: u(`/tin-tuc/${c.slug}/`), changeFrequency: 'weekly', priority: 0.4 });
  return items;
}
