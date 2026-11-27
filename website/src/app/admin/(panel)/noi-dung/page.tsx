import Link from 'next/link';
import type { ContentStatus, ContentType, Prisma } from '@prisma/client';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/content';
import { fmtDateTime } from '@/lib/time';
import { Flash } from '@/components/admin/Flash';

export const metadata = { title: 'Nội dung' };
const COLOR: Record<ContentStatus, string> = { DRAFT: 'gray', IN_REVIEW: 'amber', APPROVED: 'blue', SCHEDULED: 'blue', PUBLISHED: 'green', ARCHIVED: 'red' };

export default async function ContentList({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  await requirePermission('content.view');
  const type = (searchParams.type as ContentType) || undefined;
  const status = (searchParams.status as ContentStatus) || undefined;
  const page = Math.max(1, Number(searchParams.page ?? 1) || 1);
  const where: Prisma.ContentWhereInput = {
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
    ...(searchParams.q ? { OR: [{ title: { contains: searchParams.q, mode: 'insensitive' } }, { path: { contains: searchParams.q } }] } : {}),
    ...(searchParams.review === 'pending' ? { requiresMedicalReview: true, medicalReviewedAt: null } : {}),
    ...(searchParams.changed === '1' ? { livePath: { not: null }, status: { not: 'PUBLISHED' } } : {}),
  };
  const [rows, total, queue] = await Promise.all([
    prisma.content.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * 40, take: 40 }),
    prisma.content.count({ where }),
    prisma.content.groupBy({ by: ['status'], _count: true }),
  ]);
  const qc = (s: ContentStatus) => queue.find((q) => q.status === s)?._count ?? 0;
  const qs = new URLSearchParams(Object.entries(searchParams).filter(([k, v]) => v && !['page', 'ok', 'err'].includes(k)) as [string, string][]);
  return (
    <>
      <div className="adm-head">
        <div><h1>Nội dung</h1><p className="sub">{total} mục · Chờ duyệt: {qc('IN_REVIEW')} · Đã hẹn giờ: {qc('SCHEDULED')}</p></div>
        <div className="row">
          {(Object.keys(TYPE_LABEL) as ContentType[]).map((t) => <Link key={t} className="b sm" href={`/admin/noi-dung/moi/?type=${t}`}>+ {TYPE_LABEL[t]}</Link>)}
        </div>
      </div>
      <Flash sp={searchParams} />
      <div className="tabs">
        <Link href="/admin/noi-dung/" aria-current={!status && !searchParams.review ? 'page' : undefined}>Tất cả</Link>
        {(['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'] as ContentStatus[]).map((s) => (
          <Link key={s} href={`/admin/noi-dung/?status=${s}`} aria-current={status === s ? 'page' : undefined}>{STATUS_LABEL[s]} ({qc(s)})</Link>
        ))}
        <Link href="/admin/noi-dung/?review=pending" aria-current={searchParams.review ? 'page' : undefined}>Chưa duyệt chuyên môn</Link>
      </div>
      <form className="filters" method="get">
        {status && <input type="hidden" name="status" value={status} />}
        <input type="search" name="q" placeholder="Tiêu đề hoặc URL…" defaultValue={searchParams.q} aria-label="Tìm" />
        <select name="type" defaultValue={type ?? ''} aria-label="Loại">
          <option value="">Mọi loại</option>
          {(Object.keys(TYPE_LABEL) as ContentType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <button className="b" type="submit">Lọc</button>
      </form>
      <div className="panel tbl-wrap" style={{ padding: 0 }}>
        <table className="tbl">
          <thead><tr><th>Tiêu đề</th><th>Loại</th><th>Trạng thái</th><th>Công khai</th><th>Duyệt chuyên môn</th><th>Cập nhật</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/admin/noi-dung/${c.id}/`}><strong>{c.title}</strong></Link><div className="small muted">{c.path}</div></td>
                <td>{TYPE_LABEL[c.type]}</td>
                <td><span className={`pill ${COLOR[c.status]}`}>{STATUS_LABEL[c.status]}</span>{c.status === 'SCHEDULED' && <div className="small">{fmtDateTime(c.publishAt)}</div>}</td>
                <td>{c.livePath ? <a href={c.livePath} target="_blank" rel="noopener" className="small">Xem ↗</a> : <span className="muted small">Chưa</span>}</td>
                <td>{!c.requiresMedicalReview ? <span className="muted small">Không cần</span> : c.medicalReviewedAt ? <span className="pill green">Đã duyệt</span> : <span className="pill amber">Chưa</span>}</td>
                <td className="small">{fmtDateTime(c.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 1 && <Link className="b sm" href={`?${qs}&page=${page - 1}`}>‹ Trước</Link>}
        {page * 40 < total && <Link className="b sm" href={`?${qs}&page=${page + 1}`}>Sau ›</Link>}
      </div>
    </>
  );
}
