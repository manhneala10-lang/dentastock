import { requirePermission } from '@/lib/auth';
import { conversionReport } from '@/lib/leads';
import { addDays, vnDate } from '@/lib/time';

export const metadata = { title: 'Báo cáo chuyển đổi' };
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export default async function Report({ searchParams }: { searchParams: { from?: string; to?: string } }) {
  const u = await requirePermission('crm.report');
  const to = searchParams.to || vnDate();
  const from = searchParams.from || addDays(to, -29);
  const r = await conversionReport(u, from, to);
  return (
    <>
      <h1>Báo cáo chuyển đổi theo nguồn</h1>
      <p className="sub">Chỉ số tổng hợp, không chứa thông tin cá nhân. “Đã đặt lịch” = đã từng được nhân viên xác nhận lịch; “Đã đến” gồm cả Hoàn tất.</p>
      <form className="filters" method="get">
        <input type="date" name="from" defaultValue={from} aria-label="Từ ngày" />
        <input type="date" name="to" defaultValue={to} aria-label="Đến ngày" />
        <button className="b" type="submit">Xem</button>
      </form>
      <div className="grid4" style={{ marginBottom: 18 }}>
        <div className="kpi"><div className="v">{r.total.leads}</div><div className="l">Yêu cầu</div></div>
        <div className="kpi"><div className="v">{r.total.booked}</div><div className="l">Lịch đã xác nhận</div></div>
        <div className="kpi"><div className="v">{r.total.arrived}</div><div className="l">Lượt đến</div></div>
        <div className="kpi"><div className="v">{r.total.leads ? pct(r.total.arrived / r.total.leads) : '—'}</div><div className="l">Tỷ lệ yêu cầu → đến</div></div>
      </div>
      <div className="panel tbl-wrap" style={{ padding: 0 }}>
        <table className="tbl">
          <thead><tr><th>Nguồn</th><th>Yêu cầu</th><th>Đã đặt lịch</th><th>Tỷ lệ đặt lịch</th><th>Đã đến</th><th>Tỷ lệ đến</th></tr></thead>
          <tbody>
            {r.rows.map((x) => (
              <tr key={x.source}><td>{x.source}</td><td>{x.leads}</td><td>{x.booked}</td><td>{pct(x.bookRate)}</td><td>{x.arrived}</td><td>{pct(x.arriveRate)}</td></tr>
            ))}
            {!r.rows.length && <tr><td colSpan={6} className="muted">Chưa có dữ liệu trong khoảng thời gian này.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
