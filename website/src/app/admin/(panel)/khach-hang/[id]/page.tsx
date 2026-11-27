import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { LEAD_STATUS_LABEL, allowedNext } from '@/lib/leads';
import { fmtDate, fmtDateTime, toVnInput } from '@/lib/time';
import { Flash } from '@/components/admin/Flash';
import { assignAction, followUpAction, noteAction, statusAction } from '../actions';

export const metadata = { title: 'Chi tiết khách hàng' };
const EVENT: Record<string, string> = { CREATED: 'Tạo yêu cầu', STATUS: 'Đổi trạng thái', NOTE: 'Ghi chú', CALL: 'Cuộc gọi', ASSIGN: 'Phân công', FOLLOW_UP: 'Nhắc theo dõi', DUPLICATE_SUBMIT: 'Khách gửi lại yêu cầu' };

export default async function LeadDetail({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  const u = await requirePermission('crm.view');
  const lead = await prisma.lead.findUnique({ where: { id: params.id }, include: { assignedTo: true, events: { orderBy: { createdAt: 'desc' } } } });
  if (!lead) notFound();
  const users = await prisma.user.findMany({ select: { id: true, fullName: true, role: true, isActive: true } });
  const name = (id: string | null) => users.find((x) => x.id === id)?.fullName ?? 'Hệ thống';
  const staff = users.filter((x) => x.isActive && ['ADMIN', 'RECEPTION'].includes(x.role));
  const next = allowedNext(lead.status);
  const canEdit = can(u, 'crm.edit');
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="small"><Link href="/admin/khach-hang/">← Khách hàng</Link></p>
          <h1>{lead.fullName} <span className="pill">{lead.code}</span></h1>
          <p className="sub">
            <a href={`tel:${lead.phone}`}><strong>{lead.phone}</strong></a> · Trạng thái: <strong>{LEAD_STATUS_LABEL[lead.status]}</strong>
            {lead.appointmentAt ? <> · Lịch đã xác nhận: <strong>{fmtDateTime(lead.appointmentAt)}</strong></> : <> · <span className="pill amber">Chưa có lịch xác nhận</span></>}
          </p>
        </div>
      </div>
      <Flash sp={searchParams} />
      <div className="grid2">
        <div>
          <section className="panel">
            <h2>Thông tin yêu cầu</h2>
            <table className="tbl"><tbody>
              <tr><td className="muted">Dịch vụ quan tâm</td><td>{lead.serviceInterest ?? '—'}</td></tr>
              <tr><td className="muted">Ngày mong muốn (khách chọn)</td><td>{fmtDate(lead.preferredDate)}</td></tr>
              <tr><td className="muted">Lời nhắn</td><td style={{ whiteSpace: 'pre-wrap' }}>{lead.message ?? '—'}</td></tr>
              <tr><td className="muted">Nguồn</td><td>{lead.source}{lead.utmSource && ` · utm: ${lead.utmSource}/${lead.utmMedium ?? ''}/${lead.utmCampaign ?? ''}`}</td></tr>
              <tr><td className="muted">Trang gửi</td><td className="small">{lead.landingPage ?? '—'}</td></tr>
              <tr><td className="muted">Giới thiệu từ</td><td className="small">{lead.referrer ?? '—'}</td></tr>
              <tr><td className="muted">Tạo lúc</td><td>{fmtDateTime(lead.createdAt)}</td></tr>
              <tr><td className="muted">Xác nhận bởi</td><td>{lead.confirmedById ? `${name(lead.confirmedById)} · ${fmtDateTime(lead.confirmedAt)}` : '—'}</td></tr>
            </tbody></table>
          </section>
          {canEdit && next.length > 0 && (
            <section className="panel">
              <h2>Chuyển trạng thái</h2>
              <form action={statusAction}>
                <input type="hidden" name="id" value={lead.id} />
                <div className="grid2">
                  <div className="f">
                    <label htmlFor="to">Trạng thái mới</label>
                    <select id="to" name="to" required>
                      {next.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
                    </select>
                  </div>
                  <div className="f">
                    <label htmlFor="appointmentAt">Ngày giờ hẹn đã xác nhận</label>
                    <input id="appointmentAt" name="appointmentAt" type="datetime-local" defaultValue={toVnInput(lead.appointmentAt)} />
                    <span className="hint">Bắt buộc khi chuyển sang “Đã đặt lịch”.</span>
                  </div>
                </div>
                <div className="f"><label htmlFor="snote">Ghi chú (bắt buộc khi hủy)</label><input id="snote" name="note" type="text" /></div>
                <button className="b primary" type="submit">Cập nhật</button>
              </form>
            </section>
          )}
          {canEdit && (
            <section className="panel grid2" style={{ alignItems: 'end' }}>
              <form action={assignAction}>
                <input type="hidden" name="id" value={lead.id} />
                <div className="f">
                  <label htmlFor="assigneeId">Nhân viên phụ trách</label>
                  <select id="assigneeId" name="assigneeId" defaultValue={lead.assignedToId ?? ''} disabled={!can(u, 'crm.assign')}>
                    <option value="">— Chưa phân công —</option>
                    {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                  </select>
                </div>
                <button className="b" type="submit" disabled={!can(u, 'crm.assign')}>Phân công</button>
              </form>
              <form action={followUpAction}>
                <input type="hidden" name="id" value={lead.id} />
                <div className="f">
                  <label htmlFor="followUpAt">Nhắc theo dõi lúc</label>
                  <input id="followUpAt" name="followUpAt" type="datetime-local" defaultValue={toVnInput(lead.followUpAt)} />
                </div>
                <button className="b" type="submit">Đặt nhắc</button>
              </form>
            </section>
          )}
        </div>
        <div>
          {canEdit && (
            <section className="panel">
              <h2>Ghi chú / cuộc gọi</h2>
              <form action={noteAction}>
                <input type="hidden" name="id" value={lead.id} />
                <div className="f"><textarea name="note" required maxLength={2000} aria-label="Nội dung ghi chú" /></div>
                <div className="row">
                  <select name="type" style={{ width: 160 }} aria-label="Loại">
                    <option value="NOTE">Ghi chú</option>
                    <option value="CALL">Cuộc gọi</option>
                  </select>
                  <button className="b primary" type="submit">Lưu</button>
                </div>
              </form>
            </section>
          )}
          <section className="panel">
            <h2>Lịch sử tương tác</h2>
            <ul className="timeline">
              {lead.events.map((e) => (
                <li key={e.id}>
                  <strong>{EVENT[e.type] ?? e.type}</strong>
                  {e.fromStatus && e.toStatus && <> · {LEAD_STATUS_LABEL[e.fromStatus]} → {LEAD_STATUS_LABEL[e.toStatus]}</>}
                  <span className="muted small"> · {fmtDateTime(e.createdAt)} · {e.userId ? name(e.userId) : 'Website'}</span>
                  {e.note && <div style={{ whiteSpace: 'pre-wrap' }}>{e.note}</div>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
