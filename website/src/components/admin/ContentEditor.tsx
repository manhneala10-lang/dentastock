import type { Author, Category, Content, ContentRevision, ContentType } from '@prisma/client';
import Link from 'next/link';
import { can, type SessionUser } from '@/lib/auth';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/content';
import { env } from '@/lib/env';
import { fmtDateTime, toVnInput } from '@/lib/time';
import { saveAction, workflowAction } from '@/app/admin/(panel)/noi-dung/actions';
import { RichText } from './RichText';
import { ImageInput } from './ImageInput';
import { SeoFields } from './SeoFields';

type D = Record<string, unknown>;
const arr = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const s = (v: unknown) => (typeof v === 'string' ? v : '');

function TypeFields({ type, data }: { type: ContentType; data: D }) {
  switch (type) {
    case 'SERVICE':
      return (
        <>
          <div className="grid2">
            <div className="f"><label htmlFor="d_group">Nhóm dịch vụ</label><input id="d_group" name="d_group" type="text" defaultValue={s(data.group)} /></div>
            <div className="f"><label htmlFor="d_priceGroup">Nhóm bảng giá liên quan</label><input id="d_priceGroup" name="d_priceGroup" type="text" defaultValue={s(data.priceGroup)} /></div>
          </div>
          <label className="row small"><input type="checkbox" name="d_inNav" defaultChecked={!!data.inNav} /> Ưu tiên hiển thị trên menu/trang chủ</label>
          <div className="f" style={{ marginTop: 10 }}><label htmlFor="d_highlights">Điểm nổi bật (mỗi dòng một ý)</label><textarea id="d_highlights" name="d_highlights" defaultValue={arr<string>(data.highlights).join('\n')} /></div>
          <div className="f">
            <label htmlFor="d_faqs">Câu hỏi thường gặp</label>
            <textarea id="d_faqs" name="d_faqs" style={{ minHeight: 120 }} defaultValue={arr<{ q: string; a: string }>(data.faqs).map((f) => `H: ${f.q}\nĐ: ${f.a}`).join('\n\n')} />
            <span className="hint">Mỗi câu: dòng “H: câu hỏi”, dòng “Đ: trả lời”, cách nhau một dòng trống. FAQ hiển thị trên trang và có dữ liệu cấu trúc FAQPage.</span>
          </div>
        </>
      );
    case 'DOCTOR':
      return (
        <>
          <div className="grid2">
            <div className="f"><label htmlFor="d_degree">Học vị</label><input id="d_degree" name="d_degree" type="text" defaultValue={s(data.degree)} /></div>
            <div className="f"><label htmlFor="d_position">Chức danh</label><input id="d_position" name="d_position" type="text" defaultValue={s(data.position)} /></div>
          </div>
          <div className="f"><label htmlFor="d_specialties">Chuyên môn (mỗi dòng một mục)</label><textarea id="d_specialties" name="d_specialties" defaultValue={arr<string>(data.specialties).join('\n')} /></div>
          <div className="f"><label htmlFor="d_certificates">Chứng nhận (mỗi dòng: URL ảnh | mô tả)</label><textarea id="d_certificates" name="d_certificates" defaultValue={arr<{ src: string; alt: string }>(data.certificates).map((c) => `${c.src} | ${c.alt}`).join('\n')} /></div>
        </>
      );
    case 'CASE':
      return (
        <>
          <div className="grid2">
            <div className="f"><label htmlFor="d_service">Dịch vụ</label><input id="d_service" name="d_service" type="text" defaultValue={s(data.service)} /></div>
            <div className="f"><label htmlFor="d_videoUrl">Video (YouTube)</label><input id="d_videoUrl" name="d_videoUrl" type="text" defaultValue={s(data.videoUrl)} /></div>
          </div>
          <div className="f"><label htmlFor="d_images">Ảnh ca điều trị (mỗi dòng: URL | mô tả)</label><textarea id="d_images" name="d_images" defaultValue={arr<{ src: string; alt: string }>(data.images).map((c) => `${c.src} | ${c.alt}`).join('\n')} /></div>
          <div className="flash warn">
            <label className="row"><input type="checkbox" name="d_consent" defaultChecked={!!data.consent} /> <strong>Đã có văn bản đồng ý công khai hình ảnh của khách hàng</strong></label>
            <input type="text" name="d_consentNote" defaultValue={s(data.consentNote)} placeholder="Số/ngày văn bản đồng ý, nơi lưu" style={{ marginTop: 6 }} aria-label="Ghi chú đồng ý" />
          </div>
        </>
      );
    case 'POST':
      return <div className="f"><label htmlFor="d_tags">Thẻ (phân cách bằng dấu phẩy)</label><input id="d_tags" name="d_tags" type="text" defaultValue={arr<string>(data.tags).join(', ')} /></div>;
    case 'FAQ':
      return <div className="f"><label htmlFor="d_service">Dịch vụ liên quan</label><input id="d_service" name="d_service" type="text" defaultValue={s(data.service)} /></div>;
    default:
      return (
        <div className="f"><label htmlFor="d_template">Mẫu trang</label>
          <select id="d_template" name="d_template" defaultValue={s(data.template) || 'default'}><option value="default">Mặc định</option><option value="policy">Chính sách</option></select>
        </div>
      );
  }
}

export function ContentEditor({
  user, type, c, categories, authors, revisions, cannibal,
}: {
  user: SessionUser; type: ContentType; c: Content | null; categories: Category[]; authors: Author[]; revisions: ContentRevision[]; cannibal: { title: string; path: string }[];
}) {
  const data = ((c?.data ?? {}) as D) || {};
  const refs = arr<{ title: string; url: string }>(c?.references);
  const editable = can(user, 'content.edit');
  const status = c?.status ?? 'DRAFT';
  const medicalOk = !c?.requiresMedicalReview || !!c?.medicalReviewedAt;
  return (
    <div className="editor-layout">
      <form action={saveAction} id="content-form">
        <input type="hidden" name="id" value={c?.id ?? ''} />
        <input type="hidden" name="type" value={type} />
        <section className="panel">
          <div className="f"><label htmlFor="title">Tiêu đề</label><input id="title" name="title" type="text" defaultValue={c?.title ?? ''} required maxLength={200} disabled={!editable} /></div>
          <div className="grid2">
            <div className="f">
              <label htmlFor="slug">Slug</label>
              <input id="slug" name="slug" type="text" defaultValue={c?.slug ?? ''} placeholder="tự tạo từ tiêu đề" disabled={!editable} />
              <span className="hint">URL: {c?.path ?? '(sau khi lưu)'}{c?.livePath && c.livePath !== c.path ? ` — đang công khai tại ${c.livePath}, đổi slug sẽ tự tạo chuyển hướng 301` : ''}</span>
            </div>
            {type === 'POST' ? (
              <div className="f"><label htmlFor="categoryId">Chuyên mục</label>
                <select id="categoryId" name="categoryId" defaultValue={c?.categoryId ?? ''} disabled={!editable}><option value="">—</option>{categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              </div>
            ) : (
              <div className="grid2">
                <div className="f"><label htmlFor="sortOrder">Thứ tự</label><input id="sortOrder" name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} /></div>
                <div className="f"><label htmlFor="menuPriority">Ưu tiên menu</label><input id="menuPriority" name="menuPriority" type="number" defaultValue={c?.menuPriority ?? ''} /></div>
              </div>
            )}
          </div>
          <div className="f"><label htmlFor="excerpt">Tóm tắt</label><textarea id="excerpt" name="excerpt" defaultValue={c?.excerpt ?? ''} maxLength={600} style={{ minHeight: 60 }} disabled={!editable} /></div>
          <div className="f"><span className="lbl">Nội dung</span><RichText name="body" initial={c?.body ?? ''} /></div>
          <TypeFields type={type} data={data} />
        </section>
        <section className="panel">
          <h2>Ảnh đại diện</h2>
          <ImageInput name="featuredImage" altName="featuredAlt" initial={c?.featuredImage ?? ''} initialAlt={c?.featuredAlt ?? ''} />
        </section>
        <section className="panel">
          <h2>Chuyên môn & nguồn</h2>
          <div className="grid2">
            <div className="f"><label htmlFor="authorId">Tác giả</label>
              <select id="authorId" name="authorId" defaultValue={c?.authorId ?? ''}><option value="">—</option>{authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </div>
            <div className="f"><label htmlFor="medicalReviewerId">Bác sĩ duyệt chuyên môn</label>
              <select id="medicalReviewerId" name="medicalReviewerId" defaultValue={c?.medicalReviewerId ?? ''}><option value="">—</option>{authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </div>
          </div>
          <label className="row small"><input type="checkbox" name="requiresMedicalReview" defaultChecked={c?.requiresMedicalReview ?? type !== 'PAGE'} /> Nội dung có thông tin chẩn đoán/điều trị/chỉ định/kết quả — bắt buộc bác sĩ duyệt trước khi công khai</label>
          <div className="f" style={{ marginTop: 10 }}>
            <label htmlFor="references">Nguồn tham khảo (mỗi dòng: Tên nguồn | URL)</label>
            <textarea id="references" name="references" defaultValue={refs.map((r) => `${r.title} | ${r.url}`).join('\n')} />
          </div>
        </section>
        <section className="panel">
          <h2>SEO</h2>
          <SeoFields initial={{ seoTitle: c?.seoTitle ?? '', metaDescription: c?.metaDescription ?? '', title: c?.title ?? '' }} path={c?.path ?? '/…/'} siteUrl={env.siteUrl} />
          <div className="grid2" style={{ marginTop: 12 }}>
            <div className="f"><label htmlFor="focusKeyword">Từ khóa chính</label><input id="focusKeyword" name="focusKeyword" type="text" defaultValue={c?.focusKeyword ?? ''} /></div>
            <div className="f"><label htmlFor="canonical">Canonical (để trống = chính URL này)</label><input id="canonical" name="canonical" type="text" defaultValue={c?.canonical ?? ''} /></div>
          </div>
          {cannibal.length > 0 && (
            <div className="flash warn">Từ khóa chính đang được dùng ở: {cannibal.map((x) => <Link key={x.path} href={x.path} target="_blank" style={{ textDecoration: 'underline', marginRight: 8 }}>{x.title}</Link>)} — cân nhắc gộp hoặc phân tách ý định tìm kiếm.</div>
          )}
          <div className="grid2">
            <ImageInput name="ogImage" initial={c?.ogImage ?? ''} label="Ảnh chia sẻ (Open Graph)" />
            <div>
              <div className="f"><label htmlFor="relatedIds">Nội dung liên quan (ID, phân cách dấu phẩy)</label><input id="relatedIds" name="relatedIds" type="text" defaultValue={(c?.relatedIds ?? []).join(', ')} /></div>
              <label className="row small"><input type="checkbox" name="noindex" defaultChecked={c?.noindex ?? false} /> Không lập chỉ mục (noindex)</label>
            </div>
          </div>
        </section>
        {editable && (
          <div className="row" style={{ position: 'sticky', bottom: 0, background: '#f4f6f4', padding: '10px 0' }}>
            <button className="b primary" type="submit" name="then" value="save">Lưu bản nháp</button>
            {(status === 'DRAFT' || !c) && <button className="b" type="submit" name="then" value="submit">Lưu & gửi duyệt</button>}
            {c && <a className="b" href={`/preview/content/${c.id}/`} target="_blank" rel="noopener">Xem trước ↗</a>}
          </div>
        )}
      </form>

      <aside>
        {c && (
          <section className="panel">
            <h2>Quy trình</h2>
            <p>Trạng thái bản làm việc: <strong>{STATUS_LABEL[status]}</strong></p>
            <p className="small">Công khai: {c.livePath ? <a href={c.livePath} target="_blank" rel="noopener">{c.livePath}</a> : 'chưa'}{c.liveAt && ` · ${fmtDateTime(c.liveAt)}`}</p>
            {c.livePath && status !== 'PUBLISHED' && <p className="flash warn small">Bản đang công khai là phiên bản cũ. Thay đổi chỉ hiển thị sau khi duyệt và xuất bản lại.</p>}
            <p className="small">Duyệt chuyên môn: {!c.requiresMedicalReview ? 'không yêu cầu' : c.medicalReviewedAt ? `đã duyệt ${fmtDateTime(c.medicalReviewedAt)}` : <span className="pill amber">chưa duyệt</span>}</p>
            {c.status === 'SCHEDULED' && <p className="small">Hẹn xuất bản: <strong>{fmtDateTime(c.publishAt)}</strong></p>}
            <div style={{ display: 'grid', gap: 8 }}>
              {status === 'DRAFT' && can(user, 'content.edit') && (
                <form action={workflowAction}><input type="hidden" name="id" value={c.id} /><button className="b" name="op" value="submit">Gửi duyệt</button></form>
              )}
              {c.requiresMedicalReview && !c.medicalReviewedAt && can(user, 'content.medical_review') && (
                <form action={workflowAction}><input type="hidden" name="id" value={c.id} /><button className="b gold" name="op" value="medical">Xác nhận duyệt chuyên môn</button></form>
              )}
              {['IN_REVIEW', 'APPROVED', 'SCHEDULED', 'DRAFT'].includes(status) && can(user, 'content.publish') && (
                <form action={workflowAction} className="panel" style={{ margin: 0, padding: 10, background: '#fafbfa' }}>
                  <input type="hidden" name="id" value={c.id} />
                  <div className="f"><label htmlFor="publishAt">Hẹn giờ (để trống = xuất bản ngay)</label><input id="publishAt" name="publishAt" type="datetime-local" defaultValue={toVnInput(c.publishAt)} /></div>
                  <button className="b primary" name="op" value="publish" disabled={!medicalOk} title={!medicalOk ? 'Cần duyệt chuyên môn trước' : undefined}>Duyệt & xuất bản</button>
                  {!medicalOk && <p className="small muted">Cần bác sĩ duyệt chuyên môn trước.</p>}
                </form>
              )}
              {['IN_REVIEW', 'APPROVED', 'SCHEDULED'].includes(status) && (can(user, 'content.publish') || can(user, 'content.medical_review')) && (
                <form action={workflowAction} className="row"><input type="hidden" name="id" value={c.id} /><input type="text" name="note" placeholder="Lý do trả lại" aria-label="Lý do" style={{ flex: 1 }} /><button className="b danger sm" name="op" value="reject">Trả lại</button></form>
              )}
              {c.livePath && can(user, 'content.publish') && (
                <form action={workflowAction}><input type="hidden" name="id" value={c.id} /><button className="b danger sm" name="op" value="unpublish">Gỡ khỏi website</button></form>
              )}
            </div>
          </section>
        )}
        {c && (
          <section className="panel">
            <h2>Phiên bản</h2>
            <ul className="timeline">
              {revisions.map((r) => (
                <li key={r.id} className="row" style={{ justifyContent: 'space-between' }}>
                  <span>v{r.version} · {r.note}<br /><span className="small muted">{fmtDateTime(r.createdAt)}</span></span>
                  {can(user, 'content.edit') && (
                    <form action={workflowAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="version" value={r.version} /><button className="b sm" name="op" value="restore">Khôi phục</button></form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="small muted">Loại: {TYPE_LABEL[type]}{c?.source ? ` · Nguồn: ${c.source}` : ''}{c?.aiGenerated ? ' · Bản nháp AI' : ''}</p>
      </aside>
    </div>
  );
}
