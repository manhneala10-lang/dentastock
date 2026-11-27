import Link from 'next/link';
import type { SeoTaskStatus } from '@prisma/client';
import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { addDays, dateOnly, fmtDateTime, vnDate } from '@/lib/time';
import { labelTask } from '@/lib/seo/job';
import { aiConnected } from '@/lib/seo/ai';
import { Flash } from '@/components/admin/Flash';
import { taskAction } from '../actions';

export const metadata = { title: 'Lịch biên tập' };
const TS: Record<SeoTaskStatus, string> = { TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', WAITING_REVIEW: 'Chờ duyệt', DONE: 'Xong', CANCELLED: 'Hủy' };
const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default async function Calendar({ searchParams }: { searchParams: { view?: string; start?: string; ok?: string; err?: string } }) {
  const u = await requirePermission('seo.view');
  const view = searchParams.view === 'day' ? 'day' : 'week';
  const today = vnDate();
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = searchParams.start ?? (view === 'week' ? addDays(today, -((dow + 6) % 7)) : today);
  const days = view === 'week' ? 7 : 1;
  const end = addDays(start, days - 1);
  const [tasks, scheduled, backlog] = await Promise.all([
    prisma.seoTask.findMany({ where: { dueDate: { gte: dateOnly(start), lte: dateOnly(end) } }, include: { opportunity: true }, orderBy: { createdAt: 'asc' } }),
    prisma.content.findMany({ where: { OR: [{ status: 'SCHEDULED', publishAt: { gte: dateOnly(start), lt: dateOnly(addDays(end, 1)) } }, { liveAt: { gte: dateOnly(start), lt: dateOnly(addDays(end, 1)) } }] }, select: { id: true, title: true, publishAt: true, liveAt: true, status: true } }),
    prisma.seoTask.findMany({ where: { status: { in: ['TODO', 'IN_PROGRESS', 'WAITING_REVIEW'] } }, include: { opportunity: true }, orderBy: [{ dueDate: 'asc' }], take: 50 }),
  ]);
  const manage = can(u, 'seo.manage');
  const ai = aiConnected();
  return (
    <>
      <div className="adm-head">
        <div><h1>Lịch biên tập</h1><p className="sub">Nhiệm vụ từ vòng SEO hằng ngày và bài hẹn giờ/đã đăng.</p></div>
        <div className="row">
          <Link className={`b sm ${view === 'day' ? 'primary' : ''}`} href="?view=day">Ngày</Link>
          <Link className={`b sm ${view === 'week' ? 'primary' : ''}`} href="?view=week">Tuần</Link>
          <Link className="b sm" href={`?view=${view}&start=${addDays(start, -days)}`}>‹</Link>
          <Link className="b sm" href={`?view=${view}`}>Hôm nay</Link>
          <Link className="b sm" href={`?view=${view}&start=${addDays(start, days)}`}>›</Link>
        </div>
      </div>
      <Flash sp={searchParams} />
      <div className="cal" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }}>
        {Array.from({ length: days }, (_, i) => addDays(start, i)).map((d) => (
          <div key={d} className={`day${d === today ? ' today' : ''}`}>
            <div className="d">{DOW[new Date(`${d}T00:00:00Z`).getUTCDay()]} {d.slice(8)}/{d.slice(5, 7)}</div>
            {tasks.filter((t) => t.dueDate.toISOString().slice(0, 10) === d).map((t) => <a key={t.id} href={`#t-${t.id}`} className="item">{labelTask(t.type)} · {t.opportunity?.query ?? t.targetPath}<br /><span className="muted">{TS[t.status]}</span></a>)}
            {scheduled.filter((c) => vnDate((c.publishAt ?? c.liveAt)!) === d).map((c) => <Link key={c.id} href={`/admin/noi-dung/${c.id}/`} className="item pub">{c.status === 'SCHEDULED' ? '⏰ ' : '✓ '}{c.title}</Link>)}
          </div>
        ))}
      </div>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Hàng đợi nhiệm vụ</h2>
        {backlog.map((t) => {
          const b = (t.brief ?? {}) as { targetQuery?: string; intent?: string; evidence?: string; outline?: string[]; internalLinks?: { title: string; path: string }[]; compliance?: string[] };
          return (
            <details key={t.id} id={`t-${t.id}`} className="json-group">
              <summary style={{ cursor: 'pointer' }}><strong>{t.title}</strong> <span className="pill">{TS[t.status]}</span> <span className="small muted">hạn {t.dueDate.toISOString().slice(0, 10)}</span>{t.opportunity?.isDemo && <span className="pill amber">DEMO</span>}</summary>
              <div className="grid2" style={{ marginTop: 10 }}>
                <div className="small">
                  <p><strong>Bằng chứng:</strong> {b.evidence ?? t.opportunity?.reason}</p>
                  <p><strong>Hành động đề xuất:</strong> {t.opportunity?.action}</p>
                  {b.intent && <p><strong>Ý định tìm kiếm:</strong> {b.intent}</p>}
                  {b.outline && <><strong>Dàn ý:</strong><ol>{b.outline.map((o) => <li key={o}>{o}</li>)}</ol></>}
                  {!!b.internalLinks?.length && <><strong>Liên kết nội bộ gợi ý:</strong><ul>{b.internalLinks.map((l) => <li key={l.path}><a href={l.path} target="_blank" rel="noopener">{l.title}</a></li>)}</ul></>}
                  {b.compliance && <p className="muted">{b.compliance.join(' · ')}</p>}
                </div>
                <div>
                  {t.draftContentId && <p><Link className="b sm" href={`/admin/noi-dung/${t.draftContentId}/`}>Mở bản nháp</Link></p>}
                  {t.contentId && <p><Link className="b sm" href={`/admin/noi-dung/${t.contentId}/`}>Mở nội dung cần sửa</Link></p>}
                  {manage && (
                    <form action={taskAction} style={{ display: 'grid', gap: 8 }}>
                      <input type="hidden" name="id" value={t.id} />
                      <div className="row">
                        <select name="status" defaultValue={t.status} style={{ width: 160 }} aria-label="Trạng thái">{(Object.keys(TS) as SeoTaskStatus[]).map((s) => <option key={s} value={s}>{TS[s]}</option>)}</select>
                        <input type="date" name="dueDate" defaultValue={t.dueDate.toISOString().slice(0, 10)} style={{ width: 160 }} aria-label="Hạn" />
                        <button className="b sm" name="op" value="update">Cập nhật</button>
                      </div>
                      {t.type === 'NEW_ARTICLE' && !t.draftContentId && (
                        <div className="row">
                          <button className="b sm" name="op" value="draft">Tạo bản nháp từ brief</button>
                          <button className="b sm gold" name="op" value="ai" disabled={!ai} title={ai ? undefined : 'Chưa kết nối API AI'}>Tạo bản nháp bằng AI</button>
                        </div>
                      )}
                    </form>
                  )}
                  <p className="small muted">Tạo lúc {fmtDateTime(t.createdAt)}</p>
                </div>
              </div>
            </details>
          );
        })}
        {!backlog.length && <p className="muted">Chưa có nhiệm vụ.</p>}
      </section>
    </>
  );
}
