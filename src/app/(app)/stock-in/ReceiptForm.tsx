'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { I } from '@/components/Icons';
import { checkReceiptAction, resolveCodeAction, saveReceiptAction } from './actions';

export interface ItemOpt { id: string; sku: string; name: string; baseUom: string; trackingType: string; hasExpiry: boolean; uoms: { uom: string; factor: number }[] }
interface Line { key: number; itemId: string; uom: string; qty: string; unitPrice: string; discount: string; lotNo: string; expiryDate: string; serialNos: string[] }
interface Header { supplierId: string; warehouseId: string; docDate: string; invoiceNo: string; invoiceDate: string; vatRate: string; note: string }
type Check = { checks: { level: string; label: string }[]; errors: string[]; approvals: string[]; goods: number; vat: number; total: number };

const nf = new Intl.NumberFormat('vi-VN');
let seq = 1;

export function ReceiptForm(props: {
  id?: string; docNo?: string; status?: string; editable: boolean; flash?: string;
  suppliers: { id: string; code: string; name: string; paymentTermDays: number }[];
  warehouses: { id: string; code: string; name: string }[];
  items: ItemOpt[]; header: Header; lines: Omit<Line, 'key'>[]; showCost: boolean;
}) {
  const router = useRouter();
  const [header, setHeader] = useState<Header>(props.header);
  const [lines, setLines] = useState<Line[]>(props.lines.map((l) => ({ ...l, key: seq++ })));
  const [check, setCheck] = useState<Check | null>(null);
  const FLASH: Record<string, string> = { POSTED: 'Đã ghi sổ phiếu nhập. Tồn kho đã cập nhật.', PENDING_APPROVAL: 'Đã gửi duyệt. Quản lý chi nhánh sẽ duyệt phiếu này.', DRAFT: 'Đã lưu nháp.' };
  const [msg, setMsg] = useState<{ tone: string; text: string } | null>(props.flash && FLASH[props.flash] ? { tone: 'grn', text: FLASH[props.flash]! } : null);
  const [scan, setScan] = useState('');
  const [serialLine, setSerialLine] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const scanRef = useRef<HTMLInputElement>(null);
  const itemBy = useMemo(() => new Map(props.items.map((i) => [i.id, i])), [props.items]);
  const ro = !props.editable;

  const payload = () => ({
    id: props.id, ...header,
    lines: lines.map(({ key: _k, ...l }) => ({ ...l, qty: Number(l.qty || 0), unitPrice: Number(l.unitPrice || 0), discount: Number(l.discount || 0) })),
  });

  useEffect(() => {
    if (!lines.length || !header.supplierId) { setCheck(null); return; }
    const t = setTimeout(async () => {
      const r = await checkReceiptAction(payload());
      if (r.ok) setCheck(r.data);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [header, lines]);

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addItem = (itemId: string, extra: { lotNo?: string; expiry?: string; serial?: string } = {}) => {
    const item = itemBy.get(itemId)!;
    setLines((ls) => {
      const same = ls.find((l) => l.itemId === itemId && (!extra.lotNo || l.lotNo === extra.lotNo));
      if (same) {
        return ls.map((l) => {
          if (l !== same) return l;
          if (extra.serial) return l.serialNos.includes(extra.serial) ? l : { ...l, serialNos: [...l.serialNos, extra.serial], qty: String(Math.max(Number(l.qty || 0), l.serialNos.length + 1)) };
          return { ...l, qty: String(Number(l.qty || 0) + 1) };
        });
      }
      const purchaseUom = item.uoms[0]?.uom ?? item.baseUom;
      return [...ls, { key: seq++, itemId, uom: purchaseUom, qty: '1', unitPrice: '0', discount: '0', lotNo: extra.lotNo ?? '', expiryDate: extra.expiry ?? '', serialNos: extra.serial ? [extra.serial] : [] }];
    });
  };
  const onScan = async () => {
    const code = scan.trim();
    if (!code) return;
    setScan('');
    const r = await resolveCodeAction(code);
    if (!r.ok) setMsg({ tone: 'red', text: r.error });
    else { setMsg(null); addItem(r.data.itemId, r.data); }
    scanRef.current?.focus();
  };
  const save = (submit: boolean) => start(async () => {
    const r = await saveReceiptAction(payload(), submit);
    if (!r.ok) { setMsg({ tone: 'red', text: r.error }); return; }
    setMsg({ tone: 'grn', text: FLASH[r.data.status] ?? 'Đã lưu.' });
    router.replace(`/stock-in/${r.data.id}?saved=${r.data.status}`);
    router.refresh();
  });

  const lineTotal = (l: Line) => Math.round(Number(l.qty || 0) * Number(l.unitPrice || 0)) - Number(l.discount || 0);
  const goods = lines.reduce((s, l) => s + lineTotal(l), 0);
  const vat = Math.round((goods * Number(header.vatRate || 0)) / 100);
  const sup = props.suppliers.find((s) => s.id === header.supplierId);
  const step = props.status === 'POSTED' ? 3 : props.status === 'PENDING_APPROVAL' ? 2 : 1;

  return (
    <div className="content">
      <div className="page-head" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <a href="/stock-in" className="small strong" style={{ textDecoration: 'none' }}>← Nhập kho</a>
          <h1>{props.docNo ? `Phiếu nhập ${props.docNo}` : 'Phiếu nhập mới'}</h1>
        </div>
        <ol className="stepper" aria-label="Tiến trình phiếu">
          <li className={step >= 1 ? 'on' : ''}><span className="dot">1</span>Nháp</li><li aria-hidden="true" className="bar" />
          <li className={step >= 2 ? 'on' : ''}><span className="dot">2</span>Chờ duyệt</li><li aria-hidden="true" className="bar" />
          <li className={step >= 3 ? 'on' : ''}><span className="dot">3</span>Đã ghi sổ</li>
        </ol>
      </div>
      {msg && <div className={`alert ${msg.tone}`} role="status" style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>}

      <div className="split">
        <div className="split-main">
          <section className="card" style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            <label className="fld">Nhà cung cấp *
              <select className="sel" disabled={ro} value={header.supplierId} onChange={(e) => setHeader({ ...header, supplierId: e.target.value })}>
                <option value="">— Chọn —</option>
                {props.suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
              </select>
            </label>
            <label className="fld">Kho nhập *
              <select className="sel" disabled={ro} value={header.warehouseId} onChange={(e) => setHeader({ ...header, warehouseId: e.target.value })}>
                {props.warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}
              </select>
            </label>
            <label className="fld">VAT (%)<input className="inp" disabled={ro} value={header.vatRate} onChange={(e) => setHeader({ ...header, vatRate: e.target.value })} /></label>
            <label className="fld">Ngày nhập *<input className="inp" disabled={ro} value={header.docDate} placeholder="dd/mm/yyyy" onChange={(e) => setHeader({ ...header, docDate: e.target.value })} /></label>
            <label className="fld">Số hóa đơn<input className="inp" disabled={ro} value={header.invoiceNo} onChange={(e) => setHeader({ ...header, invoiceNo: e.target.value })} /></label>
            <label className="fld">Ngày hóa đơn<input className="inp" disabled={ro} value={header.invoiceDate} placeholder="dd/mm/yyyy" onChange={(e) => setHeader({ ...header, invoiceDate: e.target.value })} /></label>
          </section>

          <section className="card" style={{ minWidth: 0 }}>
            {!ro && (
              <div style={{ padding: '14px 16px', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', borderBottom: '1px solid #E4E7EC' }}>
                <label className="scan">
                  {I.barcode}
                  <input ref={scanRef} autoFocus aria-label="Quét mã vạch" placeholder="Quét mã vạch / GS1 hoặc gõ SKU để thêm dòng" value={scan} onChange={(e) => setScan(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onScan(); } }} />
                </label>
                <select className="sel" aria-label="Thêm vật tư" value="" onChange={(e) => e.target.value && addItem(e.target.value)}>
                  <option value="">+ Chọn vật tư…</option>
                  {props.items.map((i) => <option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}
                </select>
              </div>
            )}
            <div className="scroll-x">
              <table className="tbl compact">
                <thead><tr><th>#</th><th>Vật tư</th><th>Số lô</th><th>Hạn dùng</th><th className="num">SL</th><th>ĐVT</th>{props.showCost && <><th className="num">Đơn giá</th><th className="num">Thành tiền</th></>}<th></th></tr></thead>
                <tbody>
                  {lines.map((l, idx) => {
                    const item = itemBy.get(l.itemId)!;
                    const c = check?.checks[idx];
                    const tone = c ? (c.level === 'error' ? 'b-red' : c.level === 'warn' ? 'b-amb' : 'b-grn') : 'b-gry';
                    return (
                      <tr key={l.key} style={c?.level === 'warn' && c.label.startsWith('Hạn') ? { background: '#FFFAF2' } : undefined}>
                        <td>{idx + 1}</td>
                        <td style={{ minWidth: 220 }}>
                          <div className="strong">{item.name}</div>
                          <div className="small muted">{item.sku}{item.uoms[0] ? ` · ${item.uoms[0].uom} = ${item.uoms[0].factor} ${item.baseUom}` : ''}</div>
                          <div style={{ marginTop: 6 }}>
                            {item.trackingType === 'SERIAL' && !ro ? (
                              <button type="button" className={`badge ${tone}`} style={{ cursor: 'pointer' }} onClick={() => setSerialLine(serialLine === l.key ? null : l.key)}>{c?.label ?? `${l.serialNos.length} serial`}</button>
                            ) : c ? <span className={`badge ${tone}`}>{c.label}</span> : null}
                          </div>
                          {serialLine === l.key && (
                            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <textarea className="inp" rows={3} aria-label="Danh sách serial, mỗi dòng một serial" value={l.serialNos.join('\n')} onChange={(e) => update(l.key, { serialNos: e.target.value.split(/\n+/).map((s) => s.trim()).filter(Boolean) })} />
                              <span className="small muted">Mỗi dòng một serial ({l.serialNos.length})</span>
                            </div>
                          )}
                        </td>
                        <td><input className="cell" disabled={ro || !item.hasExpiry} aria-label={`Số lô dòng ${idx + 1}`} value={l.lotNo} style={{ width: 90 }} onChange={(e) => update(l.key, { lotNo: e.target.value })} /></td>
                        <td><input className={`cell${c?.level === 'warn' && c.label.startsWith('Hạn') ? ' warn' : ''}`} disabled={ro || !item.hasExpiry} aria-label={`Hạn dùng dòng ${idx + 1}`} placeholder="dd/mm/yyyy" value={l.expiryDate} style={{ width: 104 }} onChange={(e) => update(l.key, { expiryDate: e.target.value })} /></td>
                        <td className="num"><input className="cell" disabled={ro} aria-label={`Số lượng dòng ${idx + 1}`} value={l.qty} style={{ width: 60, textAlign: 'right' }} onChange={(e) => update(l.key, { qty: e.target.value })} /></td>
                        <td>
                          <select className="cell" disabled={ro} aria-label={`Đơn vị dòng ${idx + 1}`} value={l.uom} onChange={(e) => update(l.key, { uom: e.target.value })}>
                            <option value={item.baseUom}>{item.baseUom}</option>
                            {item.uoms.map((u) => <option key={u.uom} value={u.uom}>{u.uom}</option>)}
                          </select>
                        </td>
                        {props.showCost && <>
                          <td className="num"><input className="cell" disabled={ro} aria-label={`Đơn giá dòng ${idx + 1}`} value={l.unitPrice} style={{ width: 100, textAlign: 'right' }} onChange={(e) => update(l.key, { unitPrice: e.target.value.replace(/\D/g, '') })} /></td>
                          <td className="num strong">{nf.format(lineTotal(l))}</td>
                        </>}
                        <td>{!ro && <button type="button" aria-label={`Xóa dòng ${idx + 1}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} style={{ border: 0, background: 'transparent', color: '#475467', cursor: 'pointer', fontSize: 16 }}>×</button>}</td>
                      </tr>
                    );
                  })}
                  {!lines.length && <tr><td colSpan={9} className="muted">Quét mã hoặc chọn vật tư để thêm dòng.</td></tr>}
                </tbody>
              </table>
            </div>
            {check && (check.approvals.length > 0 || check.errors.length > 0) && (
              <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {check.approvals.map((a, i) => <div key={i} className="alert amb"><b>Cần duyệt:</b><span>{a}. Phiếu sẽ chuyển sang Quản lý chi nhánh duyệt.</span></div>)}
                {check.errors.map((e, i) => <div key={i} className="alert red"><b>Chưa gửi được:</b><span>{e}</span></div>)}
              </div>
            )}
          </section>
        </div>

        <aside className="split-side">
          {props.showCost && (
            <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <h2 style={{ marginBottom: 4 }}>Tổng phiếu</h2>
              <div className="sum-row"><span className="muted">Tiền hàng ({lines.length} dòng)</span><span className="num">{nf.format(goods)} đ</span></div>
              <div className="sum-row"><span className="muted">VAT (không vào giá vốn)</span><span className="num">{nf.format(vat)} đ</span></div>
              <div style={{ height: 1, background: '#E4E7EC' }} />
              <div className="sum-row" style={{ fontWeight: 700, fontSize: 16 }}><span>Tổng thanh toán</span><span className="num">{nf.format(goods + vat)} đ</span></div>
              {sup && <div className="small muted">Công nợ đến hạn sau {sup.paymentTermDays} ngày kể từ ngày hóa đơn</div>}
            </section>
          )}
          <label className="fld" style={{ fontSize: 13 }}>Ghi chú<textarea className="inp" disabled={ro} rows={3} value={header.note} onChange={(e) => setHeader({ ...header, note: e.target.value })} /></label>
          {!ro && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn" style={{ flex: 1 }} disabled={pending || !lines.length} onClick={() => save(false)}>Lưu nháp</button>
              <button className="btn pri" style={{ flex: 2 }} disabled={pending || !lines.length || !!check?.errors.length} onClick={() => save(true)}>{check?.approvals.length ? 'Gửi duyệt' : 'Ghi sổ'}</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
