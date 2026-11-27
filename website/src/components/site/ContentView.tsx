import Link from 'next/link';
import type { ContentType } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import type { LiveSnapshot } from '@/lib/content';
import { articleLd, faqLd, physicianLd } from '@/lib/seo/jsonld';
import { fmtDate } from '@/lib/time';
import { CardGrid, JsonLd, PageHero, SideBooking } from './Page';

export type ViewContent = LiveSnapshot & { id: string; publishedAt: Date | null; updatedAt: Date };

const SECTION: Partial<Record<ContentType, { name: string; path: string }>> = {
  SERVICE: { name: 'Dịch vụ', path: '/dich-vu/' },
  DOCTOR: { name: 'Bác sĩ', path: '/bac-si/' },
  CASE: { name: 'Khách hàng', path: '/ca-dieu-tri/' },
  POST: { name: 'Tin tức', path: '/tin-tuc/' },
  FAQ: { name: 'Hỏi đáp', path: '/hoi-dap-chuyen-gia/' },
};

export async function ContentView({ c, preview = false }: { c: ViewContent; preview?: boolean }) {
  const site = await getSetting('site');
  const [author, reviewer, category] = await Promise.all([
    c.authorId ? prisma.author.findUnique({ where: { id: c.authorId } }) : null,
    c.medicalReviewerId ? prisma.author.findUnique({ where: { id: c.medicalReviewerId } }) : null,
    c.categoryId ? prisma.category.findUnique({ where: { id: c.categoryId } }) : null,
  ]);
  const data = (c.data ?? {}) as Record<string, unknown>;
  const faqs = (Array.isArray(data.faqs) ? data.faqs : []) as { q: string; a: string }[];
  const refs = (Array.isArray(c.references) ? c.references : []) as { title: string; url: string }[];
  const related = c.relatedIds?.length
    ? await prisma.content.findMany({ where: { id: { in: c.relatedIds }, livePath: { not: null } }, take: 6 })
    : c.type === 'POST' && c.categoryId
      ? await prisma.content.findMany({ where: { type: 'POST', categoryId: c.categoryId, livePath: { not: null }, NOT: { id: c.id } }, orderBy: { publishedAt: 'desc' }, take: 3 })
      : [];

  const crumbs = [
    ...(SECTION[c.type] ? [SECTION[c.type]!] : []),
    ...(c.type === 'POST' && category ? [{ name: category.name, path: `/tin-tuc/${category.slug}/` }] : []),
    { name: c.title, path: c.path },
  ];
  const updated = c.updatedAt ?? c.publishedAt;
  const isMedical = c.requiresMedicalReview;

  return (
    <>
      {preview && (
        <div style={{ background: '#fff3cd', borderBottom: '1px solid #e6cf85', padding: '10px 16px', fontSize: 13, textAlign: 'center' }}>
          Bản xem trước — chưa công khai. Trang không được lập chỉ mục.
        </div>
      )}
      <PageHero crumbs={crumbs} title={c.title} lead={c.type === 'POST' ? null : c.excerpt} eyebrow={SECTION[c.type]?.name}>
        {c.type !== 'PAGE' && (
          <div className="meta-line">
            {c.publishedAt && <span>Đăng: {fmtDate(c.publishedAt)}</span>}
            {updated && <span>Cập nhật: {fmtDate(updated)}</span>}
            {author && <span>Tác giả: {author.name}</span>}
            {isMedical && reviewer && c.medicalReviewedAt && <span>Duyệt chuyên môn: {reviewer.name}</span>}
          </div>
        )}
      </PageHero>
      <div className="container page-body">
        <div className="layout-2">
          <article>
            {c.featuredImage && c.type !== 'DOCTOR' && (
              <img src={c.featuredImage} alt={c.featuredAlt || c.title} style={{ width: '100%', height: 'auto', borderRadius: 14, marginBottom: 28 }} />
            )}
            {c.type === 'DOCTOR' && <DoctorHead c={c} />}
            {c.type === 'CASE' && <CaseGallery data={data} />}
            <div className="prose" dangerouslySetInnerHTML={{ __html: c.body }} />
            {faqs.length > 0 && (
              <section className="faq" style={{ marginTop: 40 }} aria-labelledby="faq-title">
                <h2 className="display" style={{ fontSize: 32, marginBottom: 16 }} id="faq-title">
                  Câu hỏi thường gặp
                </h2>
                {faqs.map((f) => (
                  <details key={f.q}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
                <JsonLd data={faqLd(faqs)} />
              </section>
            )}
            {(isMedical || refs.length > 0) && c.type !== 'PAGE' && (
              <section className="review-box" aria-label="Thông tin chuyên môn">
                {isMedical && (
                  <p style={{ margin: 0 }}>
                    {reviewer && c.medicalReviewedAt ? (
                      <>
                        Nội dung được <strong>{reviewer.name}</strong> duyệt chuyên môn ngày {fmtDate(c.medicalReviewedAt)}.
                      </>
                    ) : (
                      'Nội dung được bác sĩ của Nha khoa Đức Hậu duyệt chuyên môn trước khi đăng.'
                    )}{' '}
                    Thông tin mang tính tham khảo, không thay thế thăm khám trực tiếp. Kết quả điều trị phụ thuộc vào tình trạng của từng người.
                  </p>
                )}
                {refs.length > 0 && (
                  <>
                    <h2 style={{ marginTop: 14 }}>Nguồn tham khảo</h2>
                    <ol>
                      {refs.map((r) => (
                        <li key={r.url}>
                          <a href={r.url} target="_blank" rel="noopener nofollow">
                            {r.title}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </section>
            )}
          </article>
          <SideBooking site={site} service={c.type === 'SERVICE' ? c.title : undefined} />
        </div>
        {related.length > 0 && (
          <section style={{ marginTop: 64 }} aria-labelledby="related-title">
            <h2 className="display" style={{ fontSize: 34, marginBottom: 24 }} id="related-title">
              Bài viết <em>liên quan</em>
            </h2>
            <CardGrid
              headingLevel={3}
              items={related.map((r) => ({ href: r.livePath!, title: r.title, excerpt: r.excerpt, image: r.featuredImage, imageAlt: r.featuredAlt }))}
            />
          </section>
        )}
      </div>
      {c.type === 'DOCTOR' ? (
        <JsonLd data={physicianLd({ name: c.title, path: c.path, image: c.featuredImage, position: String(data.position ?? ''), specialties: (data.specialties as string[]) ?? [] })} />
      ) : c.type !== 'PAGE' ? (
        <JsonLd
          data={articleLd({
            title: c.seoTitle || c.title,
            path: c.path,
            description: c.metaDescription || c.excerpt,
            image: c.featuredImage,
            published: c.publishedAt,
            modified: updated,
            author: author?.name,
            reviewer: isMedical && c.medicalReviewedAt ? reviewer?.name : null,
            reviewedAt: c.medicalReviewedAt,
          })}
        />
      ) : null}
    </>
  );
}

function DoctorHead({ c }: { c: ViewContent }) {
  const d = c.data as { degree?: string; position?: string; specialties?: string[]; certificates?: { src: string; alt: string }[] };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,260px) 1fr', gap: 28, marginBottom: 32 }} className="doctor-head">
      {c.featuredImage && <img src={c.featuredImage} alt={c.featuredAlt || c.title} style={{ width: '100%', borderRadius: 14, objectFit: 'cover', aspectRatio: '4/5' }} />}
      <div>
        {d.position && <p style={{ margin: 0, fontWeight: 700 }}>{d.position}</p>}
        {d.degree && <p className="lead">{d.degree}</p>}
        {!!d.specialties?.length && (
          <div className="chips" style={{ marginTop: 10 }}>
            {d.specialties.map((s) => (
              <span key={s} className="tag">
                {s}
              </span>
            ))}
          </div>
        )}
        {!!d.certificates?.length && (
          <div className="certs" style={{ flexWrap: 'wrap' }}>
            {d.certificates.map((x) => (
              <a key={x.src} href={x.src} target="_blank" rel="noopener" title={x.alt} style={{ width: 120, height: 84 }}>
                <img src={x.src} alt={x.alt} loading="lazy" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CaseGallery({ data }: { data: Record<string, unknown> }) {
  const imgs = (Array.isArray(data.images) ? data.images : []) as { src: string; alt: string }[];
  return (
    <>
      {imgs.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14, marginBottom: 24 }}>
          {imgs.map((i) => (
            <img key={i.src} src={i.src} alt={i.alt} loading="lazy" style={{ width: '100%', borderRadius: 12 }} />
          ))}
        </div>
      )}
      <p className="notice">Kết quả điều trị phụ thuộc vào tình trạng răng miệng và đáp ứng của từng người. Hình ảnh được công bố khi có sự đồng ý của khách hàng.</p>
      {typeof data.videoUrl === 'string' && data.videoUrl && (
        <p>
          <Link href={data.videoUrl} target="_blank" rel="noopener">
            Xem video ca điều trị
          </Link>
        </p>
      )}
    </>
  );
}
