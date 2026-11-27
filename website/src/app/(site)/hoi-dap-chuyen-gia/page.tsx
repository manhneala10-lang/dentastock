import { getLiveByPath, listLive } from '@/lib/content';
import { JsonLd, PageHero } from '@/components/site/Page';
import { faqLd } from '@/lib/seo/jsonld';
import { buildMetadata } from '@/lib/seo/meta';
import { plainText } from '@/lib/sanitize';

export const revalidate = 300;
export const metadata = buildMetadata({
  title: 'Hỏi đáp chuyên gia nha khoa',
  description: 'Câu hỏi thường gặp về niềng răng, Implant, răng sứ, nhổ răng khôn được bác sĩ Nha khoa Đức Hậu giải đáp.',
  path: '/hoi-dap-chuyen-gia/',
});

export default async function Faq() {
  const [faqs, page] = await Promise.all([listLive('FAQ', { orderBy: 'sort' }), getLiveByPath('/hoi-dap-chuyen-gia/')]);
  return (
    <>
      <PageHero crumbs={[{ name: 'Hỏi đáp', path: '/hoi-dap-chuyen-gia/' }]} eyebrow="Hỏi đáp chuyên gia" title="Câu hỏi" accent="thường gặp." />
      <div className="container page-body">
        <div className="faq" style={{ maxWidth: 860 }}>
          {faqs.map((f) => (
            <details key={f.id} id={f.slug}>
              <summary>{f.title}</summary>
              <div className="prose" dangerouslySetInnerHTML={{ __html: f.body }} />
              <a className="link-more" href={f.path}>Xem chi tiết</a>
            </details>
          ))}
          {faqs.length > 0 && <JsonLd data={faqLd(faqs.map((f) => ({ q: f.title, a: plainText(f.body, 600) })))} />}
          {page?.body && <div className="prose" dangerouslySetInnerHTML={{ __html: page.body }} />}
        </div>
      </div>
    </>
  );
}
