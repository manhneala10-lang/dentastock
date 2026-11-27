import Link from 'next/link';
import type { LeadStatus } from '@prisma/client';
import { can, requirePermission } from '@/lib/auth';
import { LEAD_STATUS_LABEL, PIPELINE, listLeads, type LeadFilter } from '@/lib/leads';
import { prisma } from '@/lib/db';
import { fmtDate, fmtDateTime } from '@/lib/time';
import { Flash } from '@/components/admin/Flash';

export const metadata = { title: 'Khách hàng' };
const COLOR: Record<LeadStatus, string> = { NEW: 'blue', CONTACTED: 'amber', BOOKED: 'green', ARRIVED: 'green', COMPLETED: 'gray', CANCELLED: 'red' };
type SP = Record<string, string | undefined>;

export default async function Leads({ searchParams }: { searchParams: SP }) {
  const u = await requirePermission('crm.view');
  const f: LeadFilter = { q: searchParams.q, status: (searchParams.status as LeadStatus) || '', source: searchParams.source, assignee: searchParams.assignee, from: searchParams.from, to: searchParams.to, due: searchParams.due === '1' ? '1' : '' };
  const page = Math.max(1, Number(searchParams.page ?? 1) || 1);
  const [{ rows, total }, counts, staff, sources] = await Promise.all([
    listLeads(u, f, page),
    prisma.lead.groupBy({ by: ['status'], where: { isTest: false }, _count: true }),
    prisma.user.findMany({ where: { role: { in: ['ADMIN', 'RECEPTION'] }, isActive: true }, select: { id: true, fullName: true } }),
    prisma.lead.findMany({ distinct: ['source'], select: { source: true } }),
  ]);
  const qs = new URLSearchParams(Object.entries(searchParams).filter(([k, v]) => v && k !== 'page' && k !== 'ok' && k !== 'err') as [string, string][]);
  const count = (s: LeadStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Khách hàng</h1>
          <p className="sub">Yêu cầu đặt lịch từ website và các kênh khác. {total} kết quả.</p>
        </div>
        <div className="row">
          {can(u, 'crm.export') && <a className="b" href={`/admin/khach-hang/export/?${qs}`}>Xuất CSV</a>}
          <Link className="b primary" href="/admin/khach-hang/moi/">+ Thêm khách</Link>
        </div>
      </div>
      <Flash sp={searchParams} />
      <div className="tabs">
        <Link href="/admin/khach-hang/" aria-current={!f.status && !f.due ? 'page' : undefined}>Tất cả</Link>
        {[...PIPELINE, 'CANCELLED' as const].map((s) => (
          <Link key={s} href={`/admin/khach-hang/?status=${s}`} aria-current={f.status === s ? 'page' : undefined}>
            {LEAD_STATUS_LABEL[s]} ({count(s)})
          </Link>
        ))}
        <Link href="/admin/khach-hang/?due=1" aria-current={f.due ? 'page' : undefined}>Cần theo dõi</Link>
      </div>
      <form className="filters" method="get">
        {f.status && <input type="hidden" name="status" value={f.status} />}
        <input type="search" name="q" placeholder="Tên, SĐT, mã…" defaultValue={f.q} aria-label="Tìm kiếm" />
        <select name="source" defaultValue={f.source ?? ''} aria-label="Nguồn">
          <option value="">Mọi nguồn</option>
          {sources.map((s) => <option key={s.source}>{s.source}</option>)}
          <option value="google">google (UTM)</option>
          <option value="facebook">facebook (UTM)</option>
        </select>
        <select name="assignee" defaultValue={f.assignee ?? ''} aria-label="Phụ trách">
          <option value="">Mọi người phụ trách</option>
          <option value="none">Chưa phân công</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
        </select>
        <input type="date" name="from" defaultValue={f.from} aria-label="Từ ngày" />
        <input type="date" name="to" defaultValue={f.to} aria-label="Đến ngày" />
        <button className="b" type="submit">Lọc</button>
      </form>
      <div className="panel tbl-wrap" style={{ padding: 0 }}>
        <table className="tbl">
          <thead>
            <tr><th>Mã</th><th>Khách hàng</th><th>Dịch vụ</th><th>Ngày mong muốn</th><th>Trạng thái</th><th>Lịch xác nhận</th><th>Phụ trách</th><th>Nguồn</th><th>Tạo lúc</th></tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/admin/khach-hang/${l.id}/`}><strong>{l.code}</strong></Link></td>
                <td><Link href={`/admin/khach-hang/${l.id}/`}>{l.fullName}</Link><div className="muted small">{l.phone}</div></td>
                <td>{l.serviceInterest ?? '—'}</td>
                <td>{fmtDate(l.preferredDate)}</td>
                <td><span className={`pill ${COLOR[l.status]}`}>{LEAD_STATUS_LABEL[l.status]}</span>{l.followUpAt && <div className="small muted">Nhắc: {fmtDateTime(l.followUpAt)}</div>}</td>
                <td>{l.appointmentAt ? fmtDateTime(l.appointmentAt) : <span className="muted">Chưa</span>}</td>
                <td>{l.assignedTo?.fullName ?? <span className="muted">—</span>}</td>
                <td className="small">{l.utmSource ? `${l.utmSource}${l.utmMedium ? ' / ' + l.utmMedium : ''}` : l.source}</td>
                <td className="small">{fmtDateTime(l.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="muted" style={{ padding: 24, textAlign: 'center' }}>Không có khách hàng phù hợp.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 1 && <Link className="b sm" href={`?${qs}&page=${page - 1}`}>‹ Trước</Link>}
        {page * 30 < total && <Link className="b sm" href={`?${qs}&page=${page + 1}`}>Sau ›</Link>}
      </div>
    </>
  );
}
