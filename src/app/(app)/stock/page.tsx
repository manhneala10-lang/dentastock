import Link from 'next/link';
import { Fragment } from 'react';
import { requireUser, can, assertPermission } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { stockOverview } from '@/server/queries';
import { prisma } from '@/server/db';
import { fmtDate, fmtNum, fmtVnd } from '@/lib/format';

type SP = { warehouseId?: string; categoryId?: string; q?: string; status?: string; open?: string; page?: string };
const PAGE = 50;

export default async function StockPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  assertPermission(user, 'stock.view', branch.id);
  const showCost = can(user, 'cost.view'); // BR-AUTH-02
  const data = await stockOverview(branch.id, searchParams);
  const categories = await prisma.itemCategory.findMany({ orderBy: { name: 'asc' } });
  const page = Math.max(1, Number(searchParams.page ?? 1));
  const rows = data.rows.slice((page - 1) * PAGE, page * PAGE);
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...searchParams, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/stock?${p.toString()}`;
  };
  const chips = [
    { key: '', label: `Tất cả · ${fmtNum(data.counts.all)}` },
    { key: 'below', label: `Dưới min · ${data.counts.below}` },
    { key: 'near', label: `Cận hạn · ${data.counts.near}` },
    { key: 'expired', label: `Hết hạn · ${data.counts.expired}` },
  ];
  return (
    <div className="content">
      <div className="page-head">
        <div><h1>Tồn kho</h1><p className="sub">Tồn khả dụng = tồn thực − đã giữ chỗ − kho cách ly</p></div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {can(user, 'stock_in.create') && <Link className="btn pri" href="/stock-in/new">+ Tạo phiếu nhập</Link>}
        </div>
      </div>

      <form className="card" style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
        <label className="fld">Kho
          <select className="sel" name="warehouseId" defaultValue={searchParams.warehouseId ?? ''}>
            <option value="">Tất cả kho {branch.code}</option>
            {data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}
          </select>
        </label>
        <label className="fld">Nhóm vật tư
          <select className="sel" name="categoryId" defaultValue={searchParams.categoryId ?? ''}>
            <option value="">Tất cả nhóm</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="fld" style={{ flex: '1 1 240px' }}>Tìm trong danh sách
          <input className="inp" name="q" defaultValue={searchParams.q ?? ''} placeholder="SKU, tên, mã vạch" />
        </label>
        {searchParams.status && <input type="hidden" name="status" value={searchParams.status} />}
        <button className="btn" type="submit">Lọc</button>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Lọc theo trạng thái">
          {chips.map((c) => (
            <Link key={c.key} className={`chip${(searchParams.status ?? '') === c.key ? ' on' : ''}`} href={qs({ status: c.key, page: '' })}>{c.label}</Link>
          ))}
        </div>
      </form>

      <section className="card" style={{ minWidth: 0 }}>
        <div className="scroll-x">
          <table className="tbl">
            <thead>
              <tr><th></th><th>Vật tư</th><th>Nhóm</th><th>ĐVT</th><th className="num">Tồn thực</th><th className="num">Khả dụng</th><th className="num">Min / Max</th>{showCost && <><th className="num">Giá BQ</th><th className="num">Giá trị</th></>}<th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const open = searchParams.open === r.item.id;
                const hasDetail = r.lots.length > 0 || r.serials.length > 0;
                return (
                  <Fragment key={r.item.id}>
                    <tr style={open ? { background: '#F6FBFB' } : undefined}>
                      <td>{hasDetail && <Link aria-label={open ? 'Thu gọn' : 'Mở rộng'} href={qs({ open: open ? '' : r.item.id })} style={{ textDecoration: 'none', color: '#344054', padding: 6 }}>{open ? '▾' : '▸'}</Link>}</td>
                      <td><div className="strong">{r.item.name}</div><div className="small muted">{r.item.sku} · {r.item.trackingType === 'SERIAL' ? 'theo serial' : r.item.trackingType === 'LOT' ? `theo lô${r.lots.length > 1 ? ` · ${r.lots.length} lô` : ''}` : 'không theo lô'}</div></td>
                      <td className="nowrap">{r.item.category.name}</td>
                      <td>{r.item.baseUom}</td>
                      <td className="num">{fmtNum(r.onHand)}</td>
                      <td className={`num${r.status.key === 'below' ? ' t-red' : ''}`} style={r.status.key === 'below' ? { fontWeight: 700 } : undefined}>{fmtNum(r.available)}</td>
                      <td className="num">{r.min || r.max ? `${fmtNum(r.min)} / ${fmtNum(r.max)}` : '—'}</td>
                      {showCost && <><td className="num">{fmtNum(r.avg)}</td><td className="num">{fmtNum(r.value)}</td></>}
                      <td><span className={`badge b-${r.status.tone}`}>{r.status.label}</span></td>
                    </tr>
                    {open && r.item.trackingType === 'SERIAL' && r.serials.map((s) => (
                      <tr key={s.serialNo} className="row-sub"><td></td><td colSpan={2}>Serial <b>{s.serialNo}</b>{s.lotNo ? ` · Lô ${s.lotNo}` : ''}{s.expiryDate ? ` · HSD ${fmtDate(s.expiryDate)}` : ''}</td><td colSpan={3}>{s.warehouse}</td><td colSpan={showCost ? 4 : 2}>{s.status === 'RESERVED' ? <span className="badge b-blu">Đã giữ cho ca</span> : <span className="badge b-grn">Sẵn sàng</span>}</td></tr>
                    ))}
                    {open && r.item.trackingType !== 'SERIAL' && r.lots.map((l, i) => (
                      <tr key={i} className="row-sub"><td></td><td colSpan={2}>Lô <b>{l.lotNo}</b>{l.expiryDate ? ` · HSD ${fmtDate(l.expiryDate)}` : ''}</td><td colSpan={3}>{l.warehouse} · {fmtNum(l.qty)} {r.item.baseUom}</td><td colSpan={showCost ? 4 : 2}>{l.quarantined ? <span className="badge b-gry">Cách ly</span> : l.days !== null && l.days < 0 ? <span className="badge b-red">Đã hết hạn</span> : l.days !== null && l.days <= 30 ? <span className="badge b-amb">Còn {l.days} ngày</span> : <span className="badge b-grn">Sẵn sàng</span>}</td></tr>
                    ))}
                  </Fragment>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={10} className="muted">Không có vật tư phù hợp bộ lọc.</td></tr>}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 16px', fontSize: 13, color: '#475467' }}>
          <span>Hiển thị {rows.length ? (page - 1) * PAGE + 1 : 0}–{(page - 1) * PAGE + rows.length} / {fmtNum(data.rows.length)} mã{showCost && <> · Tổng giá trị đang lọc: <b style={{ color: '#101828' }}>{fmtVnd(data.totalValue)}</b></>}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {page > 1 ? <Link className="btn sm" href={qs({ page: String(page - 1) })}>Trước</Link> : <span className="btn sm" aria-disabled="true" style={{ opacity: 0.5 }}>Trước</span>}
            {page * PAGE < data.rows.length ? <Link className="btn sm" href={qs({ page: String(page + 1) })}>Sau</Link> : <span className="btn sm" aria-disabled="true" style={{ opacity: 0.5 }}>Sau</span>}
          </div>
        </div>
      </section>
    </div>
  );
}
