import Link from 'next/link';
import { prisma } from '@/lib/db';
import { countLive, listLive } from '@/lib/content';
import { CardGrid, PageHero, Pager } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';
import { pageNum } from '@/lib/public';

export const revalidate = 300;
const PER = 12;
type P = { searchParams: { trang?: string } };

export async function generateMetadata({ searchParams }: P) {
  const page = pageNum(searchParams.trang);
  return buildMetadata({
    title: page > 1 ? `Tin tức nha khoa – trang ${page}` : 'Tin tức & kiến thức nha khoa',
    description: 'Kiến thức chăm sóc răng miệng, chỉnh nha, Implant, răng sứ và tin tức từ Nha khoa Đức Hậu.',
    path: page > 1 ? `/tin-tuc/?trang=${page}` : '/tin-tuc/',
  });
}

export default async function News({ searchParams }: P) {
  const page = pageNum(searchParams.trang);
  const [posts, total, cats] = await Promise.all([
    listLive('POST', { take: PER, skip: (page - 1) * PER }),
    countLive('POST'),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { contents: { where: { livePath: { not: null } } } } } } }),
  ]);
  const catName = new Map(cats.map((c) => [c.id, c.name]));
  return (
    <>
      <PageHero crumbs={[{ name: 'Tin tức', path: '/tin-tuc/' }]} eyebrow="Kiến thức & cập nhật" title="Góc" accent="nha khoa." />
      <div className="container page-body">
        <nav className="chips" aria-label="Chuyên mục">
          <Link href="/tin-tuc/" aria-current="page">Tất cả</Link>
          {cats.filter((c) => c._count.contents > 0).map((c) => (
            <Link key={c.id} href={`/tin-tuc/${c.slug}/`}>{c.name}</Link>
          ))}
        </nav>
        <CardGrid items={posts.map((p) => ({ href: p.path, title: p.title, excerpt: p.excerpt, image: p.featuredImage, imageAlt: p.featuredAlt, tag: p.categoryId ? catName.get(p.categoryId) : null, date: p.publishedAt }))} />
        <Pager base="/tin-tuc/" page={page} pages={Math.ceil(total / PER)} />
      </div>
    </>
  );
}
