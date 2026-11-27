import Link from 'next/link';
import { listLive, getLiveByPath } from '@/lib/content';
import { PageHero, SideBooking } from '@/components/site/Page';
import { ArrowBox } from '@/components/site/Icons';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Dịch vụ nha khoa: chỉnh nha, Implant, răng sứ, nhổ răng khôn',
  description: 'Danh mục dịch vụ tại Nha khoa Đức Hậu (Thái Bình): chỉnh nha – niềng răng, cấy ghép Implant, răng sứ & Veneer, nhổ răng khôn, tẩy trắng và chăm sóc răng định kỳ.',
  path: '/dich-vu/',
});

export default async function Services() {
  const [services, intro, site] = await Promise.all([listLive('SERVICE', { orderBy: 'sort' }), getLiveByPath('/dich-vu/'), getSetting('site')]);
  return (
    <>
      <PageHero crumbs={[{ name: 'Dịch vụ', path: '/dich-vu/' }]} eyebrow="Dịch vụ nha khoa" title="Điều trị theo nhu cầu" accent="của từng người." lead={intro?.excerpt ?? 'Bác sĩ thăm khám, giải thích tình trạng và các lựa chọn điều trị trước khi bạn quyết định.'} />
      <div className="container page-body">
        <div className="layout-2">
          <div>
            <div className="list-grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))' }}>
              {services.map((s) => (
                <Link href={s.path} className="card post-card" key={s.id}>
                  <div className="media">{s.featuredImage && <img src={s.featuredImage} alt={s.featuredAlt || s.title} loading="lazy" />}</div>
                  <div className="body">
                    <h2>{s.title}</h2>
                    <p>{s.excerpt}</p>
                    <span className="link-more" style={{ marginTop: 12 }}>
                      Tìm hiểu thêm <ArrowBox />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            {intro?.body && <div className="prose" style={{ marginTop: 40 }} dangerouslySetInnerHTML={{ __html: intro.body }} />}
          </div>
          <SideBooking site={site} />
        </div>
      </div>
    </>
  );
}
