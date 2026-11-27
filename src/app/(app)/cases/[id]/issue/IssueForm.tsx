'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { confirmIssueAction } from './actions';

interface Consumable { itemId: string; name: string; uom: string; bomQty: number; tolerance: number; allocation: { lotNo: string; expiry: string; qty: number }[]; shortage: boolean; avgCost: number }
interface Slot { toothNo: string; defaultItemId: string }
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

export function IssueForm(props: {
  caseId: string; reasons: readonly string[]; consumables: Consumable[]; slots: Slot[];
  implantItems: { id: string; name: string; avgCost: number }[]; serials: { serialNo: string; itemId: string; lotNo: string; expiry: string }[];
  showCost: boolean; revenue: number | null; readOnly: boolean;
}) {
  const router = useRouter();
  const [actual, setActual] = useState<Record<string, string>>(Object.fromEntries(props.consumables.map((c) => [c.itemId, String(c.bomQty)])));
  const [reason, setReason] = useState<Record<string, string>>({});
  const [implants, setImplants] = useState(props.slots.map((s) => ({ toothNo: s.toothNo, itemId: s.defaultItemId, serialNo: '' })));
  const [msg, setMsg] = useState<{ tone: string; text: string } | null>(null);
  const [pending, start] = useTransition();

  const variance = (c: Consumable) => Math.round((Number(actual[c.itemId] || 0) - c.bomQty) * 1000) / 1000;
  const needsReason = (c: Consumable) => Math.abs(variance(c)) > c.tolerance + 1e-9;
  const implantCost = implants.reduce((s, i) => s + (props.implantItems.find((x) => x.id === i.itemId)?.avgCost ?? 0), 0);
  const otherCost = props.consumables.reduce((s, c) => s + Number(actual[c.itemId] || 0) * c.avgCost, 0);
  const totalCost = Math.round(implantCost + otherCost);
  const missingReason = props.consumables.some((c) => needsReason(c) && !reason[c.itemId]);
  const missingSerial = implants.some((i) => !i.serialNo);
  const varianceValue = props.consumables.reduce((s, c) => s + Math.abs(variance(c)) * c.avgCost, 0);

  const submit = () => start(async () => {
    const r = await confirmIssueAction({
      caseId: props.caseId,
      lines: props.consumables.map((c) => ({ itemId: c.itemId, actualQty: Number(actual[c.itemId] || 0), reason: reason[c.itemId] ?? '' })),
      implants: implants.map((i) => ({ toothNo: i.toothNo, serialNo: i.serialNo.trim() })),
    } as { caseId: string });
    if (!r.ok) setMsg({ tone: 'red', text: r.error });
    else { setMsg({ tone: 'grn', text: `Đã xuất kho (phiếu ${r.docNo}). Serial implant đã gắn vào hồ sơ khách.` }); router.refresh(); }
  });

  return (
    <>
      {msg && <div className={`alert ${msg.tone}`} role="status" style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>}
      <div className="split">
        <div className="split-main">
          {implants.length > 0 && (
            <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2>Implant – chọn serial và răng</h2><span className="badge b-grn">Truy vết đến bệnh nhân</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                {implants.map((imp, idx) => {
                  const avail = props.serials.filter((s) => s.itemId === imp.itemId);
                  const chosen = props.serials.find((s) => s.serialNo === imp.serialNo);
                  const firstEmpty = implants.findIndex((i) => !i.serialNo) === idx;
                  return (
                    <div key={idx} className={`implant-card${firstEmpty ? ' active' : ''}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>Răng {imp.toothNo}</b>{imp.serialNo ? <span className="badge b-grn">Đã chọn</span> : <span className="badge b-blu">Chờ quét</span>}</div>
                      <label className="fld">Implant
                        <select className="sel" disabled={props.readOnly} value={imp.itemId} onChange={(e) => setImplants((xs) => xs.map((x, i) => (i === idx ? { ...x, itemId: e.target.value, serialNo: '' } : x)))}>
                          {props.implantItems.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                        </select>
                      </label>
                      <label className="fld">Serial
                        <input className="inp" disabled={props.readOnly} list={`serials-${idx}`} placeholder="Quét mã trên hộp implant" value={imp.serialNo} onChange={(e) => setImplants((xs) => xs.map((x, i) => (i === idx ? { ...x, serialNo: e.target.value } : x)))} />
                        <datalist id={`serials-${idx}`}>{avail.filter((s) => !implants.some((o, j) => j !== idx && o.serialNo === s.serialNo)).map((s) => <option key={s.serialNo} value={s.serialNo} />)}</datalist>
                      </label>
                      <span className="small muted">{chosen ? `Lô ${chosen.lotNo} · HSD ${chosen.expiry}` : `Còn ${avail.length} serial khả dụng cùng kích cỡ`}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <section className="card" style={{ minWidth: 0 }}>
            <div className="card-head"><h2>Vật tư theo định mức × {Math.max(1, props.slots.length || 1)} răng</h2></div>
            <div className="scroll-x">
              <table className="tbl compact">
                <thead><tr><th>Vật tư · lô xuất (FEFO)</th><th className="num">Định mức</th><th className="num">Thực tế</th><th className="num">Chênh</th><th>Lý do chênh lệch</th></tr></thead>
                <tbody>
                  {props.consumables.map((c) => {
                    const v = variance(c);
                    const nr = needsReason(c);
                    return (
                      <tr key={c.itemId} style={nr ? { background: '#FFFAF2' } : undefined}>
                        <td><div className="strong">{c.name}</div><div className="small muted">{c.shortage ? <span className="t-red">Không đủ tồn khả dụng</span> : c.allocation.map((a) => `Lô ${a.lotNo}${a.expiry ? ` (HSD ${a.expiry})` : ''} · ${nf.format(a.qty)}`).join(' + ') || 'Không theo lô'}</div></td>
                        <td className="num">{nf.format(c.bomQty)}</td>
                        <td className="num"><input className={`cell${nr ? ' warn' : ''}`} disabled={props.readOnly} aria-label={`Thực tế ${c.name}`} value={actual[c.itemId]} style={{ width: 64, textAlign: 'right' }} onChange={(e) => setActual({ ...actual, [c.itemId]: e.target.value.replace(',', '.') })} /></td>
                        <td className={`num${v > 0 ? ' t-amb' : ''}`} style={{ fontWeight: v !== 0 ? 700 : 400 }}>{v > 0 ? `+${nf.format(v)}` : v < 0 ? `−${nf.format(-v)}` : '0'}</td>
                        <td>{nr ? (
                          <select className={`cell${!reason[c.itemId] ? ' warn' : ''}`} disabled={props.readOnly} aria-label={`Lý do chênh lệch ${c.name}`} value={reason[c.itemId] ?? ''} style={{ minWidth: 170 }} onChange={(e) => setReason({ ...reason, [c.itemId]: e.target.value })}>
                            <option value="">— Chọn lý do —</option>
                            {props.reasons.map((r) => <option key={r} value={r}>{r}</option>)}
                          </select>
                        ) : v !== 0 ? <span className="badge b-gry">Trong dung sai</span> : <span className="muted">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="split-side">
          {props.showCost && (
            <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <h2 style={{ marginBottom: 4 }}>Giá vốn ca (dự kiến)</h2>
              <div className="sum-row"><span className="muted">Implant ({implants.length})</span><span className="num">{nf.format(Math.round(implantCost))} đ</span></div>
              <div className="sum-row"><span className="muted">Vật tư khác</span><span className="num">{nf.format(Math.round(otherCost))} đ</span></div>
              <div style={{ height: 1, background: '#E4E7EC' }} />
              <div className="sum-row" style={{ fontWeight: 700 }}><span>Tổng giá vốn</span><span className="num">{nf.format(totalCost)} đ</span></div>
              <div className="sum-row"><span className="muted">Doanh thu ca</span><span className="num">{props.revenue !== null ? `${nf.format(props.revenue)} đ` : 'Chưa có'}</span></div>
              {props.revenue !== null && <div className="sum-row"><span className="muted">Lãi gộp</span><span className="num">{nf.format(props.revenue - totalCost)} đ</span></div>}
            </section>
          )}
          {varianceValue > 0 && <div className="alert amb"><b>Lưu ý:</b><span>Giá trị chênh lệch định mức {nf.format(Math.round(varianceValue))} đ. {varianceValue > 500_000 ? 'Quản lý chi nhánh sẽ nhận thông báo.' : 'Dưới ngưỡng 500.000 đ, không cần báo Quản lý.'}</span></div>}
          {!props.readOnly && (
            <>
              <button className="btn pri" disabled={pending || missingReason || missingSerial} onClick={submit}>Xác nhận xuất kho</button>
              <span className="small muted">{missingSerial ? 'Cần quét đủ serial implant. ' : ''}{missingReason ? 'Cần chọn lý do cho dòng chênh lệch. ' : ''}Sau khi xác nhận: trừ tồn kho, gắn serial vào hồ sơ khách, cập nhật giá vốn ca.</span>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
