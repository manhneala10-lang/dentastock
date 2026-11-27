import Link from 'next/link';
import { getLiveByPath, listLive } from '@/lib/content';
import { getSetting } from '@/lib/settings';
import { CardGrid, PageHero, SideBooking } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';

export const revalidate = 300;
export async function generateMetadata() {
  const c = await getLiveByPath('/gioi-thieu/');
  return buildMetadata({
    title: c?.seoTitle || 'Giới thiệu Nha khoa Quốc tế Đức Hậu',
    description: c?.metaDescription || 'Nha khoa Quốc tế Đức Hậu tại 213 Lê Quý Đôn, Thái Bình (Hưng Yên), do BS.CK I Bùi Đức Hậu phụ trách chuyên môn.',
    path: '/gioi-thieu/',
  });
}

export default async function About() {
  const [c, home, site, doctors] = await Promise.all([getLiveByPath('/gioi-thieu/'), getSetting('homepage'), getSetting('site'), listLive('DOCTOR', { orderBy: 'sort' })]);
  return (
    <>
      <PageHero crumbs={[{ name: 'Giới thiệu', path: '/gioi-thieu/' }]} eyebrow={home.hero.eyebrow} title="Về Nha khoa" accent="Đức Hậu." lead={c?.excerpt ?? home.hero.lead} />
      <div className="container page-body">
        <div className="layout-2">
          <div>
            <img src={home.doctor.image.src} alt={home.doctor.image.alt} style={{ width: '100%', borderRadius: 14, marginBottom: 28 }} />
            {c?.body ? <div className="prose" dangerouslySetInnerHTML={{ __html: c.body }} /> : <p className="lead">{home.doctor.lead}</p>}
            <h2 className="display" style={{ fontSize: 34, margin: '48px 0 18px' }}>{home.commitments.title}</h2>
            <div className="commit-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
              {home.commitments.items.map((it) => (
                <div key={it.title} className="card" style={{ padding: 18 }}>
                  <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>{it.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{it.desc}</p>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 28 }}>
              <Link className="link-more" href="/cong-nghe/">Xem trang thiết bị của phòng khám →</Link>
            </p>
          </div>
          <SideBooking site={site} />
        </div>
        {doctors.length > 0 && (
          <section style={{ marginTop: 56 }}>
            <h2 className="display" style={{ fontSize: 34, marginBottom: 24 }}>Đội ngũ <em>bác sĩ</em></h2>
            <CardGrid headingLevel={3} items={doctors.map((d) => ({ href: d.path, title: d.title, excerpt: d.excerpt, image: d.featuredImage }))} />
          </section>
        )}
      </div>
    </>
  );
}
