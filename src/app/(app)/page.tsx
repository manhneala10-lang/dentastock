import Link from 'next/link';
import { requireUser, can } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { dashboard } from '@/server/queries';
import { fmtDate, fmtDayMonth, fmtDayMonthTime, fmtNum, fmtVnd } from '@/lib/format';

const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export default async function DashboardPage() {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  const d = await dashboard(branch.id, user.id);
  const showCost = can(user, 'cost.view');
  const now = new Date();
  const lots30Value = d.lots30.reduce((s, l) => s + l.value, 0);
  const oldestPendingH = d.pending[0] ? Math.round((now.getTime() - d.pending[0].createdAt.getTime()) / 3_600_000) : null;
  const redLab = d.atRisk.filter((o) => o.risk.level === 'RED');
  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1>Trang chủ kho</h1>
          <p className="sub">{WEEKDAY[now.getDay()]}, {fmtDate(now)} · Số liệu cập nhật theo thời gian thực</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link className="btn" href="/cases">Xuất vật tư cho ca</Link>
          {can(user, 'stock_in.create') && <Link className="btn pri" href="/stock-in/new">+ Tạo phiếu nhập</Link>}
        </div>
      </div>

      <div className="grid-kpi">
        <div className="card kpi">
          <span className="kpi-label">Giá trị tồn kho</span>
          <span className="kpi-value nowrap" style={{ fontSize: 22, lineHeight: '31px' }}>{showCost ? fmtVnd(d.totalValue) : '—'}</span>
          <span className="kpi-note">{fmtNum(d.itemCount)} mã · {d.warehouseCount} kho</span>
        </div>
        <Link className="card kpi" href="/stock?status=below">
          <span className="kpi-label">Dưới mức tối thiểu</span>
          <span className="kpi-value t-red">{d.below.length} mã</span>
          <span className="kpi-note t-red strong">{d.below.filter((b) => b.item.abcClass === 'A').length} mã nhóm A</span>
        </Link>
        <Link className="card kpi" href="/stock?status=near">
          <span className="kpi-label">Lô cận hạn ≤ 30 ngày</span>
          <span className="kpi-value t-amb">{d.lots30.length} lô</span>
          <span className="kpi-note">{showCost ? `Giá trị ${fmtVnd(lots30Value)}` : ' '}</span>
        </Link>
        <Link className="card kpi" href="/lab-orders">
          <span className="kpi-label">Đơn Labo nguy cơ trễ</span>
          <span className="kpi-value t-red">{d.atRisk.length} đơn</span>
          <span className="kpi-note">{redLab.length} đơn mức đỏ</span>
        </Link>
        <Link className="card kpi" href="/approvals">
          <span className="kpi-label">Chờ tôi duyệt</span>
          <span className="kpi-value">{can(user, 'approval.decide') ? d.pending.length : 0} chứng từ</span>
          <span className="kpi-note">{oldestPendingH !== null && can(user, 'approval.decide') ? `Cũ nhất: ${oldestPendingH} giờ trước` : 'Không có'}</span>
        </Link>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Việc cần làm hôm nay</h2></div>
          <div>
            {d.casesToIssue > 0 && <Link className="task" href="/cases"><span className="badge b-red">Gấp</span><span style={{ flex: 1 }}>Xác nhận xuất vật tư cho <b>{d.casesToIssue} ca</b> chưa xuất</span><span className="strong" style={{ color: '#0B6E7F' }}>Mở</span></Link>}
            {redLab.slice(0, 2).map((o) => (
              <Link key={o.id} className="task" href="/lab-orders"><span className="badge b-red">Gấp</span><span style={{ flex: 1 }}>Theo dõi đơn <b>{o.orderNo}</b> – {o.risk.label.toLowerCase()}</span><span className="strong" style={{ color: '#0B6E7F' }}>Mở</span></Link>
            ))}
            {d.pending.length > 0 && can(user, 'approval.decide') && <Link className="task" href="/approvals"><span className="badge b-blu">Duyệt</span><span style={{ flex: 1 }}>Duyệt <b>{d.pending.length} chứng từ</b> đang chờ</span><span className="strong" style={{ color: '#0B6E7F' }}>Mở</span></Link>}
            {d.below.length > 0 && <Link className="task" href="/stock?status=below"><span className="badge b-amb">Đặt hàng</span><span style={{ flex: 1 }}>Lập đơn mua cho <b>{d.below.length} mã</b> dưới mức tối thiểu</span><span className="strong" style={{ color: '#0B6E7F' }}>Mở</span></Link>}
            {d.expiredLotCount > 0 && <Link className="task" href="/stock?status=expired"><span className="badge b-gry">Hủy</span><span style={{ flex: 1 }}>Lập phiếu hủy cho <b>{d.expiredLotCount} lô</b> đã hết hạn</span><span className="strong" style={{ color: '#0B6E7F' }}>Mở</span></Link>}
          </div>
        </section>

        <section className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Đơn Labo cần chú ý</h2><Link href="/lab-orders" className="small strong">Xem tất cả</Link></div>
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>Mã đơn</th><th>Khách</th><th>Hạn Labo</th><th>Hẹn gắn</th><th>Mức</th></tr></thead>
              <tbody>
                {d.board.slice(0, 5).map((o) => (
                  <tr key={o.id}>
                    <td className="strong nowrap">{o.orderNo.replace(/^LB-[A-Z0-9]+-\d{4}-/, 'LB-')}</td>
                    <td className="nowrap">{o.patientLabel}</td>
                    <td>{fmtDayMonth(o.dueDate)}</td>
                    <td className="nowrap">{fmtDayMonthTime(o.appointmentAt)}</td>
                    <td><span className={`badge ${o.risk.level === 'RED' ? 'b-red' : o.risk.level === 'AMBER' ? 'b-amb' : 'b-grn'}`}>{o.risk.level === 'RED' ? `Đỏ · ${o.risk.label.toLowerCase()}` : o.risk.level === 'AMBER' ? `Vàng · ${o.risk.label.toLowerCase()}` : 'Đúng tiến độ'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid-2">
        <section className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Vật tư dưới mức tối thiểu</h2></div>
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>Vật tư</th><th className="num">Tồn</th><th className="num">Min</th><th className="num">Đề xuất đặt</th></tr></thead>
              <tbody>
                {d.below.slice(0, 6).map((r) => (
                  <tr key={r.item.id}>
                    <td><div className="strong">{r.item.name}</div><div className="small muted">{r.item.sku}{r.item.abcClass ? ` · Nhóm ${r.item.abcClass}` : ''}</div></td>
                    <td className="num t-red" style={{ fontWeight: 700 }}>{fmtNum(r.available)}</td>
                    <td className="num">{fmtNum(r.min)}</td>
                    <td className="num">{fmtNum(Math.max(0, r.max - r.available))} {r.item.baseUom}</td>
                  </tr>
                ))}
                {d.below.length === 0 && <tr><td colSpan={4} className="muted">Không có vật tư nào dưới mức tối thiểu.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Lô sắp hết hạn</h2><Link href="/stock?status=near" className="small strong">Xem tất cả</Link></div>
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>Vật tư · Lô</th><th>Hạn dùng</th><th className="num">SL</th><th>Còn</th></tr></thead>
              <tbody>
                {d.lots30.slice(0, 6).map((l, i) => (
                  <tr key={i}>
                    <td><div className="strong">{l.item.name}</div><div className="small muted">Lô {l.lotNo}</div></td>
                    <td>{fmtDate(l.expiryDate)}</td>
                    <td className="num">{fmtNum(l.qty)} {l.item.baseUom}</td>
                    <td><span className={`badge ${(l.days ?? 0) <= 10 ? 'b-red' : 'b-amb'}`}>{l.days} ngày</span></td>
                  </tr>
                ))}
                {d.lots30.length === 0 && <tr><td colSpan={4} className="muted">Không có lô nào hết hạn trong 30 ngày.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
