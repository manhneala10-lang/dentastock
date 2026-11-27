/** Xuất vật tư theo ca điều trị: BOM × số răng, FEFO, serial implant, chênh lệch định mức (FR-C01…C05). */
import { z } from 'zod';
import { prisma, type Tx } from './db';
import { audit } from './audit';
import { nextDocNo } from './sequence';
import { postDocument } from './posting';
import { DomainError } from '@/lib/errors';
import { allocateFefo, type LotStock } from '@/domain/stock/fefo';
import { round3 } from '@/domain/stock/costing';

export const VARIANCE_REASONS = ['Ca phức tạp', 'Vật tư lỗi/rơi', 'Khách cần thêm', 'Thay kích cỡ', 'Bác sĩ chỉ định khác', 'Khác'] as const;
const VARIANCE_ALERT_VND = 500_000;

export async function caseWarehouseId(tc: { warehouseId: string | null; branchId: string }) {
  if (tc.warehouseId) return tc.warehouseId;
  const main = await prisma.warehouse.findFirstOrThrow({ where: { branchId: tc.branchId, type: 'MAIN' } });
  return main.id;
}

export async function lotStocks(db: Tx, warehouseId: string, itemId: string): Promise<LotStock[]> {
  const rows = await db.stockBalance.findMany({ where: { warehouseId, itemId, qty: { gt: 0 } } });
  const lots = await db.lot.findMany({ where: { id: { in: rows.map((r) => r.lotId).filter(Boolean) } } });
  const byId = new Map(lots.map((l) => [l.id, l]));
  return rows.map((r) => {
    const lot = byId.get(r.lotId);
    return { lotId: r.lotId, lotNo: lot?.lotNo ?? '—', expiryDate: lot?.expiryDate ?? null, status: lot?.status ?? 'ACTIVE', available: round3(Number(r.qty) - Number(r.reservedQty)) };
  });
}

/** Đề xuất phiếu xuất từ BOM (chưa ghi gì vào DB). */
export async function buildIssueProposal(caseId: string) {
  const tc = await prisma.treatmentCase.findUniqueOrThrow({ where: { id: caseId }, include: { patient: true, procedure: { include: { boms: { include: { item: true } } } } } });
  const warehouseId = await caseWarehouseId(tc);
  const teeth = Math.max(1, tc.toothNos.length);
  const version = Math.max(0, ...tc.procedure.boms.map((b) => b.version));
  const boms = tc.procedure.boms.filter((b) => b.version === version);
  const consumables = [];
  const implantSlots = [];
  for (const b of boms) {
    const bomQty = round3(Number(b.qty) * (b.perTooth ? teeth : 1));
    if (b.item.trackingType === 'SERIAL') {
      for (const tooth of tc.toothNos.length ? tc.toothNos : ['']) implantSlots.push({ toothNo: tooth, defaultItemId: b.itemId });
      continue;
    }
    const lots = await lotStocks(prisma, warehouseId, b.itemId);
    let allocation: { lotNo: string; expiryDate: Date | null; qty: number }[] = [];
    let shortage = false;
    try {
      allocation = b.item.hasExpiry ? allocateFefo(lots, bomQty) : [];
    } catch {
      shortage = true;
    }
    consumables.push({ itemId: b.itemId, name: b.item.name, uom: b.item.baseUom, bomQty, tolerance: Number(b.toleranceQty), allocation, shortage });
  }
  const implantItems = await prisma.item.findMany({ where: { isImplant: true, isActive: true }, orderBy: { name: 'asc' } });
  const serials = await prisma.serial.findMany({ where: { warehouseId, status: 'IN_STOCK', itemId: { in: implantItems.map((i) => i.id) } } });
  return { tc, warehouseId, consumables, implantSlots, implantItems, serials, bomVersion: version };
}

export const confirmSchema = z.object({
  caseId: z.string(),
  lines: z.array(z.object({ itemId: z.string(), actualQty: z.coerce.number().min(0), reason: z.string().optional().default('') })),
  implants: z.array(z.object({ toothNo: z.string(), serialNo: z.string().trim() })),
});

/** Xác nhận xuất: tạo phiếu ISSUE_CASE (tách theo lô FEFO) và ghi sổ ngay. */
export async function confirmCaseIssue(raw: unknown, userId: string) {
  const input = confirmSchema.parse(raw);
  const proposal = await buildIssueProposal(input.caseId);
  const { tc, warehouseId } = proposal;
  const errors: string[] = [];
  const bomByItem = new Map(proposal.consumables.map((c) => [c.itemId, c]));
  for (const l of input.lines) {
    const bom = bomByItem.get(l.itemId);
    const expected = bom?.bomQty ?? 0;
    const tol = bom?.tolerance ?? 0;
    if (Math.abs(l.actualQty - expected) > tol + 1e-9 && !l.reason) {
      errors.push(`${bom?.name ?? l.itemId}: chênh lệch so với định mức, bắt buộc chọn lý do`);
    }
  }
  for (const imp of input.implants) if (!imp.serialNo) errors.push(`Răng ${imp.toothNo}: chưa quét serial implant`);
  if (errors.length) throw new DomainError('VALIDATION', errors.join('\n'), 422, errors);

  const branch = await prisma.branch.findUniqueOrThrow({ where: { id: tc.branchId } });
  return prisma.$transaction(async (tx) => {
    const lines: Parameters<typeof tx.stockDocumentLine.create>[0]['data'][] = [];
    let order = 0;
    for (const l of input.lines) {
      if (l.actualQty <= 0) continue;
      const item = await tx.item.findUniqueOrThrow({ where: { id: l.itemId } });
      const bom = bomByItem.get(l.itemId);
      const allocs = item.hasExpiry ? allocateFefo(await lotStocks(tx, warehouseId, item.id), l.actualQty) : [{ lotId: '', qty: l.actualQty }];
      allocs.forEach((a, i) => {
        lines.push({
          documentId: '', itemId: item.id, lotId: a.lotId || null, uom: item.baseUom, qty: a.qty, baseQty: a.qty,
          bomQty: i === 0 ? bom?.bomQty ?? 0 : null, varianceReason: i === 0 ? l.reason || null : null, sortOrder: order++,
        });
      });
    }
    for (const imp of input.implants) {
      const serial = await tx.serial.findFirst({ where: { serialNo: imp.serialNo, warehouseId, status: { in: ['IN_STOCK', 'RESERVED'] } } });
      if (!serial) throw new DomainError('SERIAL_UNAVAILABLE', `Serial ${imp.serialNo} không có trong kho xuất`, 409);
      lines.push({ documentId: '', itemId: serial.itemId, lotId: serial.lotId, serialId: serial.id, toothNo: imp.toothNo, uom: 'cái', qty: 1, baseQty: 1, bomQty: 1, sortOrder: order++ });
    }
    if (!lines.length) throw new DomainError('EMPTY', 'Không có vật tư nào để xuất', 422);
    const docNo = await nextDocNo(tx, 'XC', branch.code, new Date());
    const doc = await tx.stockDocument.create({
      data: {
        docNo, type: 'ISSUE_CASE', branchId: tc.branchId, warehouseId, caseId: tc.id, docDate: new Date(), createdById: userId,
        lines: { create: lines.map(({ documentId: _d, ...rest }) => rest) },
      },
    });
    await audit(tx, userId, 'CREATE', 'StockDocument', doc.id, null, { docNo, caseId: tc.id });
    const posted = await postDocument(tx, doc.id, userId);
    // Cảnh báo chênh lệch giá trị lớn (FR-C03)
    const postedLines = await tx.stockDocumentLine.findMany({ where: { documentId: doc.id } });
    const varianceValue = postedLines.reduce((s, pl) => {
      if (pl.bomQty === null || pl.serialId) return s;
      const actual = postedLines.filter((x) => x.itemId === pl.itemId).reduce((a, x) => a + Number(x.baseQty), 0);
      return s + Math.abs(actual - Number(pl.bomQty)) * (pl.unitCost ?? 0);
    }, 0);
    if (varianceValue > VARIANCE_ALERT_VND) {
      const managers = await tx.userBranchRole.findMany({ where: { role: { code: 'BM' }, OR: [{ branchId: tc.branchId }, { branchId: null }] } });
      for (const m of managers) {
        await tx.notification.create({ data: { userId: m.userId, type: 'case.variance_high', title: `Chênh lệch định mức ca ${tc.caseNo}`, body: `Giá trị chênh lệch ${Math.round(varianceValue).toLocaleString('vi-VN')} đ`, link: `/cases/${tc.id}/issue`, channel: 'IN_APP' } });
      }
    }
    await tx.treatmentCase.update({ where: { id: tc.id }, data: { status: 'COMPLETED' } });
    return posted;
  }, { timeout: 30_000 });
}
