import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { countLive, listLive } from '@/lib/content';
import { CardGrid, PageHero, Pager } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';
import { pageNum } from '@/lib/public';

export const revalidate = 300;
const PER = 12;
type P = { params: { cat: string }; searchParams: { trang?: string } };

export async function generateMetadata({ params, searchParams }: P) {
  const cat = await prisma.category.findUnique({ where: { slug: params.cat } });
  if (!cat) return { title: 'Không tìm thấy', robots: { index: false } };
  const page = pageNum(searchParams.trang);
  const base = `/tin-tuc/${cat.slug}/`;
  return buildMetadata({ title: `${cat.name}${page > 1 ? ` – trang ${page}` : ''}`, description: cat.description || `Bài viết chuyên mục ${cat.name} tại Nha khoa Đức Hậu.`, path: page > 1 ? `${base}?trang=${page}` : base });
}

export default async function Category({ params, searchParams }: P) {
  const cat = await prisma.category.findUnique({ where: { slug: params.cat } });
  if (!cat) notFound();
  const page = pageNum(searchParams.trang);
  const [posts, total, cats] = await Promise.all([
    listLive('POST', { take: PER, skip: (page - 1) * PER, categoryId: cat.id }),
    countLive('POST', cat.id),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);
  if (page > 1 && posts.length === 0) notFound();
  const base = `/tin-tuc/${cat.slug}/`;
  return (
    <>
      <PageHero crumbs={[{ name: 'Tin tức', path: '/tin-tuc/' }, { name: cat.name, path: base }]} eyebrow="Chuyên mục" title={cat.name} lead={cat.description} />
      <div className="container page-body">
        <nav className="chips" aria-label="Chuyên mục">
          <Link href="/tin-tuc/">Tất cả</Link>
          {cats.map((c) => (
            <Link key={c.id} href={`/tin-tuc/${c.slug}/`} aria-current={c.id === cat.id ? 'page' : undefined}>{c.name}</Link>
          ))}
        </nav>
        <CardGrid items={posts.map((p) => ({ href: p.path, title: p.title, excerpt: p.excerpt, image: p.featuredImage, imageAlt: p.featuredAlt, date: p.publishedAt }))} />
        <Pager base={base} page={page} pages={Math.ceil(total / PER)} />
      </div>
    </>
  );
}
