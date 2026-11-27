import type { HomepageSettings } from './settings-defaults';
import type { NewsCard } from '@/components/home/HomeView';
import { listLive } from './content';
import { prisma } from './db';

/** Tin tức trang chủ: danh sách chọn tay (mặc định theo thiết kế) hoặc 3 bài mới nhất. */
export async function resolveNews(home: HomepageSettings): Promise<NewsCard[]> {
  if (home.news.source === 'manual') return home.news.items;
  try {
    const posts = await listLive('POST', { take: 3 });
    const cats = await prisma.category.findMany({ where: { id: { in: posts.map((p) => p.categoryId).filter(Boolean) as string[] } } });
    return posts.map((p) => ({
      tag: cats.find((c) => c.id === p.categoryId)?.name ?? 'Tin tức',
      title: p.title,
      href: p.path,
      image: { src: p.featuredImage || '/images/og-default.jpg', alt: p.featuredAlt || p.title },
    }));
  } catch {
    return home.news.items;
  }
}
