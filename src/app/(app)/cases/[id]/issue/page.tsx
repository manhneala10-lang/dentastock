import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, can, assertPermission } from '@/server/auth';
import { prisma } from '@/server/db';
import { buildIssueProposal, VARIANCE_REASONS } from '@/server/caseIssue';
import { fmtDate, fmtDayMonthTime, fmtVnd, initials } from '@/lib/format';
import { IssueForm } from './IssueForm';

export default async function CaseIssuePage({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const exists = await prisma.treatmentCase.findUnique({ where: { id: params.id } });
  if (!exists) notFound();
  assertPermission(user, 'issue_case.create', exists.branchId);
  const p = await buildIssueProposal(params.id);
  const { tc } = p;
  const wh = await prisma.warehouse.findUniqueOrThrow({ where: { id: p.warehouseId } });
  const doctor = await prisma.user.findUnique({ where: { id: tc.doctorId } });
  const costs = new Map((await prisma.itemCost.findMany({ where: { branchId: tc.branchId } })).map((c) => [c.itemId, c.avgCost]));
  const lots = new Map((await prisma.lot.findMany({ where: { id: { in: p.serials.map((s) => s.lotId ?? '') } } })).map((l) => [l.id, l]));
  const showCost = can(user, 'cost.view');
  const done = tc.status === 'COMPLETED';
  const issued = done ? await prisma.stockDocument.findMany({ where: { caseId: tc.id, type: 'ISSUE_CASE', status: 'POSTED' }, include: { lines: true } }) : [];
  const usedSerials = done ? await prisma.serial.findMany({ where: { caseId: tc.id } }) : [];

  return (
    <div className="content">
      <div className="page-head" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link href="/cases" className="small strong" style={{ textDecoration: 'none' }}>← Ca điều trị</Link>
          <h1>Xuất vật tư cho ca {tc.caseNo}</h1>
        </div>
        {done ? <span className="badge b-grn" style={{ fontSize: 13, padding: '4px 12px' }}>Đã xuất kho</span> : <span className="badge b-amb" style={{ fontSize: 13, padding: '4px 12px' }}>Phiếu nháp tạo tự động theo định mức (BOM v{p.bomVersion}) · chờ xác nhận</span>}
      </div>
      <section className="card" style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16 }}>
        <div className="meta"><span>Khách hàng</span><span>{initials(tc.patient.fullName)} – {tc.patient.code}</span></div>
        <div className="meta"><span>Thủ thuật</span><span>{tc.procedure.name}{tc.toothNos.length > 1 ? ` × ${tc.toothNos.length}` : ''}</span></div>
        <div className="meta"><span>Vị trí răng</span><span>{tc.toothNos.join(', ') || '—'}</span></div>
        <div className="meta"><span>Bác sĩ</span><span>{doctor?.fullName ?? ''}</span></div>
        <div className="meta"><span>Ghế / Kho xuất</span><span>{tc.chairCode ?? '—'} · {wh.code}</span></div>
        <div className="meta"><span>Thời gian</span><span>{fmtDayMonthTime(tc.performedAt)}</span></div>
      </section>
      {done ? (
        <section className="card scroll-x">
          <div className="card-head"><h2>Vật tư đã xuất</h2>{showCost && <span className="strong">Giá vốn vật tư: {fmtVnd(tc.materialCost)}</span>}</div>
          <table className="tbl">
            <thead><tr><th>Phiếu</th><th>Vật tư</th><th className="num">SL</th><th>Serial / Răng</th>{showCost && <th className="num">Giá vốn</th>}</tr></thead>
            <tbody>
              {issued.flatMap((d) => d.lines.map((l) => {
                const s = usedSerials.find((x) => x.id === l.serialId);
                return <tr key={l.id}><td className="nowrap">{d.docNo}</td><td>{p.consumables.find((c) => c.itemId === l.itemId)?.name ?? p.implantItems.find((i) => i.id === l.itemId)?.name}</td><td className="num">{Number(l.baseQty)}</td><td>{s ? `${s.serialNo} · răng ${s.toothNo}` : l.varianceReason ? `Lý do: ${l.varianceReason}` : '—'}</td>{showCost && <td className="num">{fmtVnd(Math.round(Number(l.baseQty) * (l.unitCost ?? 0)))}</td>}</tr>;
              }))}
            </tbody>
          </table>
        </section>
      ) : (
        <IssueForm
          caseId={tc.id} reasons={VARIANCE_REASONS} showCost={showCost} revenue={tc.revenue} readOnly={false}
          consumables={p.consumables.map((c) => ({ ...c, avgCost: costs.get(c.itemId) ?? 0, allocation: c.allocation.map((a) => ({ lotNo: a.lotNo, expiry: fmtDate(a.expiryDate), qty: a.qty })) }))}
          slots={p.implantSlots}
          implantItems={p.implantItems.map((i) => ({ id: i.id, name: i.name, avgCost: costs.get(i.id) ?? 0 }))}
          serials={p.serials.map((s) => ({ serialNo: s.serialNo, itemId: s.itemId, lotNo: lots.get(s.lotId ?? '')?.lotNo ?? '', expiry: fmtDate(lots.get(s.lotId ?? '')?.expiryDate) }))}
        />
      )}
    </div>
  );
}
