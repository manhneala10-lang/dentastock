import { listLive } from '@/lib/content';
import { CardGrid, PageHero } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Đội ngũ bác sĩ',
  description: 'Đội ngũ bác sĩ Răng Hàm Mặt tại Nha khoa Đức Hậu, do BS.CK I Bùi Đức Hậu phụ trách chuyên môn.',
  path: '/bac-si/',
});

export default async function Doctors() {
  const docs = await listLive('DOCTOR', { orderBy: 'sort' });
  return (
    <>
      <PageHero crumbs={[{ name: 'Bác sĩ', path: '/bac-si/' }]} eyebrow="Đội ngũ chuyên môn" title="Bác sĩ" accent="đồng hành cùng bạn." />
      <div className="container page-body">
        <CardGrid items={docs.map((d) => ({ href: d.path, title: d.title, excerpt: d.excerpt, image: d.featuredImage, imageAlt: d.featuredAlt, tag: String((d.data as { position?: string }).position ?? '') || null }))} />
      </div>
    </>
  );
}
