import Link from 'next/link';
import { listLive } from '@/lib/content';
import { CardGrid, PageHero } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Hành trình nụ cười – ca điều trị',
  description: 'Hình ảnh ca điều trị chỉnh nha, răng sứ, Implant đã được khách hàng đồng ý chia sẻ tại Nha khoa Đức Hậu.',
  path: '/ca-dieu-tri/',
});

type P = { searchParams: { dich_vu?: string } };
export default async function Cases({ searchParams }: P) {
  const [all, home] = await Promise.all([listLive('CASE', { orderBy: 'sort' }), getSetting('homepage')]);
  const services = [...new Set(all.map((c) => String((c.data as { service?: string }).service ?? '')).filter(Boolean))];
  const filter = searchParams.dich_vu ?? '';
  const items = filter ? all.filter((c) => (c.data as { service?: string }).service === filter) : all;
  return (
    <>
      <PageHero crumbs={[{ name: 'Khách hàng', path: '/ca-dieu-tri/' }]} eyebrow="Hình ảnh từ phòng khám" title="Hành trình" accent="nụ cười." lead={home.cases.lead} />
      <div className="container page-body">
        {services.length > 1 && (
          <nav className="chips" aria-label="Lọc theo dịch vụ">
            <Link href="/ca-dieu-tri/" aria-current={!filter ? 'page' : undefined}>Tất cả</Link>
            {services.map((s) => (
              <Link key={s} href={`/ca-dieu-tri/?dich_vu=${encodeURIComponent(s)}`} aria-current={filter === s ? 'page' : undefined}>
                {s}
              </Link>
            ))}
          </nav>
        )}
        {items.length ? (
          <CardGrid items={items.map((c) => ({ href: c.path, title: c.title, excerpt: c.excerpt, image: c.featuredImage, imageAlt: c.featuredAlt, tag: String((c.data as { service?: string }).service ?? '') || null }))} />
        ) : (
          <>
            <p className="lead">Các ca điều trị đang được cập nhật. Trong lúc chờ, bạn có thể xem một số hình ảnh tiêu biểu:</p>
            <CardGrid items={home.cases.items.map((c) => ({ href: '/dat-lich-kham/', title: c.title, image: c.image.src, imageAlt: c.image.alt, tag: c.tag }))} />
          </>
        )}
        <p className="disclaimer" style={{ marginTop: 24 }}>{home.cases.disclaimer}</p>
      </div>
    </>
  );
}
