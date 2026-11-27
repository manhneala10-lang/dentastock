import { getSetting } from '@/lib/settings';
import { getLiveByPath } from '@/lib/content';
import { prisma } from '@/lib/db';
import { CardGrid, PageHero, SideBooking } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Công nghệ nha khoa: CT Cone Beam 3D, iTero 5D, thiết kế nụ cười',
  description: 'Trang thiết bị hỗ trợ chẩn đoán tại Nha khoa Đức Hậu: chụp CT Cone Beam 3D, quét dấu răng iTero 5D và thiết kế nụ cười kỹ thuật số.',
  path: '/cong-nghe/',
});

const ANCHORS = ['ct-cone-beam', 'itero', 'thiet-ke-nu-cuoi'];
const KEYS = [['cone beam', 'ct '], ['itero'], ['thiết kế nụ cười', 'digital smile', 'dsd']];

export default async function Tech() {
  const [home, site, intro] = await Promise.all([getSetting('homepage'), getSetting('site'), getLiveByPath('/cong-nghe/')]);
  const t = home.technology;
  const posts = await prisma.content.findMany({
    where: { type: 'POST', livePath: { not: null }, OR: KEYS.flat().map((k) => ({ title: { contains: k, mode: 'insensitive' as const } })) },
    orderBy: { publishedAt: 'desc' },
    take: 6,
  });
  return (
    <>
      <PageHero crumbs={[{ name: 'Công nghệ', path: '/cong-nghe/' }]} eyebrow={t.eyebrow} title={t.title} accent={t.titleAccent} lead={t.lead} />
      <div className="container page-body">
        <div className="layout-2">
          <div style={{ display: 'grid', gap: 28 }}>
            {t.items.map((it, i) => (
              <section key={it.title} id={ANCHORS[i]} className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)', alignItems: 'center' }}>
                <img src={it.image.src} alt={it.image.alt} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', minHeight: 220 }} />
                <div style={{ padding: 28 }}>
                  <h2 style={{ margin: '0 0 10px', fontSize: 24 }}>{it.title}</h2>
                  <p className="lead" style={{ margin: 0 }}>{it.desc}</p>
                </div>
              </section>
            ))}
            {intro?.body && <div className="prose" dangerouslySetInnerHTML={{ __html: intro.body }} />}
          </div>
          <SideBooking site={site} />
        </div>
        {posts.length > 0 && (
          <section style={{ marginTop: 56 }}>
            <h2 className="display" style={{ fontSize: 34, marginBottom: 24 }}>Tìm hiểu <em>thêm</em></h2>
            <CardGrid headingLevel={3} items={posts.map((p) => ({ href: p.livePath!, title: p.title, image: p.featuredImage, excerpt: p.excerpt }))} />
          </section>
        )}
      </div>
    </>
  );
}
