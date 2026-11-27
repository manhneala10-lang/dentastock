import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { saveReceiptDraft, checkReceipt } from '@/server/stockIn';
import { approveDocument, submitDocument, postDocument } from '@/server/posting';
import { confirmCaseIssue } from '@/server/caseIssue';
import { transitionLabOrder } from '@/server/lab';
import { nextDocNo } from '@/server/sequence';
import { fixture, opening, days, vn } from './helpers';

let f: Awaited<ReturnType<typeof fixture>>;
beforeEach(async () => {
  f = await fixture();
});

const balance = async (itemId: string) => (await prisma.stockBalance.findMany({ where: { itemId } })).reduce((s, b) => s + Number(b.qty), 0);

describe('Nhập kho', () => {
  it('TC-01 nhập có lô, quy đổi đơn vị, giá vốn BQ, sổ cái, công nợ', async () => {
    await opening(f, f.glove.id, 100, 10_000, 'L0', days(500));
    const { doc } = await saveReceiptDraft({ supplierId: f.supplier.id, warehouseId: f.main.id, docDate: vn(new Date()), vatRate: 5, lines: [{ itemId: f.glove.id, uom: 'hộp', qty: 2, unitPrice: 600_000, lotNo: 'L1', expiryDate: vn(days(400)) }] }, f.creator.id);
    const posted = await submitDocument(doc.id, f.creator.id);
    expect(posted.status).toBe('POSTED');
    expect(await balance(f.glove.id)).toBe(200);
    const cost = await prisma.itemCost.findFirstOrThrow({ where: { itemId: f.glove.id } });
    expect(cost.avgCost).toBe(11_000);
    expect(await prisma.stockLedger.count({ where: { documentId: doc.id } })).toBe(1);
    const payable = await prisma.payable.findFirstOrThrow({ where: { sourceId: doc.id } });
    expect(payable.amount).toBe(1_200_000 + 60_000);
  });

  it('TC-02 chặn nhập hàng đã hết hạn', async () => {
    const r = await checkReceipt({ supplierId: f.supplier.id, warehouseId: f.main.id, docDate: vn(new Date()), invoiceNo: '', invoiceDate: '', note: '', vatRate: 0, lines: [{ itemId: f.glove.id, uom: 'cái', qty: 1, unitPrice: 1, discount: 0, lotNo: 'L', expiryDate: vn(days(-1)), serialNos: [] }] });
    expect(r.errors[0]).toMatch(/hết hạn|đã qua/);
  });

  it('TC-03 implant thiếu serial không ghi sổ được', async () => {
    const { doc, check } = await saveReceiptDraft({ supplierId: f.supplier.id, warehouseId: f.main.id, docDate: vn(new Date()), lines: [{ itemId: f.implant.id, uom: 'cái', qty: 3, unitPrice: 6_000_000, lotNo: 'LI', expiryDate: vn(days(700)), serialNos: ['S1', 'S2'] }] }, f.creator.id);
    expect(check.errors.join()).toMatch(/thiếu 1 serial/);
    await expect(submitDocument(doc.id, f.creator.id)).rejects.toMatchObject({ code: 'SERIAL_COUNT_MISMATCH' });
  });

  it('Hàng cận hạn cần duyệt; TC-11 người tạo không tự duyệt được', async () => {
    const { doc } = await saveReceiptDraft({ supplierId: f.supplier.id, warehouseId: f.main.id, docDate: vn(new Date()), lines: [{ itemId: f.anest.id, uom: 'ống', qty: 10, unitPrice: 15_000, lotNo: 'A', expiryDate: vn(days(30)) }] }, f.creator.id);
    expect((await submitDocument(doc.id, f.creator.id)).status).toBe('PENDING_APPROVAL');
    expect(await balance(f.anest.id)).toBe(0);
    await expect(approveDocument(doc.id, f.creator.id)).rejects.toMatchObject({ code: 'SELF_APPROVAL' });
    expect((await approveDocument(doc.id, f.manager.id)).status).toBe('POSTED');
    expect(await balance(f.anest.id)).toBe(10);
  });

  it('TC-19 kỳ đã khóa không ghi sổ được', async () => {
    const now = new Date();
    await prisma.periodLock.create({ data: { month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, lockedBy: f.manager.id } });
    await expect(opening(f, f.glove.id, 1, 1, 'L', days(100))).rejects.toMatchObject({ code: 'PERIOD_LOCKED' });
  });
});

describe('Xuất theo ca', () => {
  async function implantCase() {
    const patient = await prisma.patient.create({ data: { code: 'BN1', fullName: 'Nguyễn Văn An' } });
    const proc = await prisma.procedure.create({ data: { code: 'P', name: 'Cấy 1 implant', boms: { create: [
      { itemId: f.implant.id, qty: 1 }, { itemId: f.anest.id, qty: 2 }, { itemId: f.glove.id, qty: 2, toleranceQty: 1 },
    ] } } });
    return prisma.treatmentCase.create({ data: { caseNo: 'XC1', branchId: f.branch.id, patientId: patient.id, procedureId: proc.id, doctorId: f.manager.id, toothNos: ['36', '46'], status: 'IN_PROGRESS', warehouseId: f.main.id } });
  }

  it('TC-04/05/08 xuất theo BOM × 2 răng, FEFO tách lô, serial gắn bệnh nhân, giá vốn ca', async () => {
    await opening(f, f.implant.id, 2, 6_800_000, 'LI', days(700), ['SN1', 'SN2']);
    await opening(f, f.anest.id, 3, 14_000, 'A-early', days(60));
    await opening(f, f.anest.id, 10, 14_000, 'A-late', days(400));
    await opening(f, f.glove.id, 50, 6_000, 'G', days(900));
    const tc = await implantCase();
    const doc = await confirmCaseIssue({ caseId: tc.id, lines: [{ itemId: f.anest.id, actualQty: 4 }, { itemId: f.glove.id, actualQty: 4 }], implants: [{ toothNo: '36', serialNo: 'SN1' }, { toothNo: '46', serialNo: 'SN2' }] }, f.creator.id);
    expect(doc.status).toBe('POSTED');
    const lines = await prisma.stockDocumentLine.findMany({ where: { documentId: doc.id, itemId: f.anest.id }, orderBy: { sortOrder: 'asc' } });
    const lots = await prisma.lot.findMany({ where: { id: { in: lines.map((l) => l.lotId!) } } });
    expect(lines.map((l) => [lots.find((x) => x.id === l.lotId)!.lotNo, Number(l.qty)])).toEqual([['A-early', 3], ['A-late', 1]]);
    const s1 = await prisma.serial.findFirstOrThrow({ where: { serialNo: 'SN1' } });
    expect(s1).toMatchObject({ status: 'USED', toothNo: '36', patientId: tc.patientId, caseId: tc.id });
    const after = await prisma.treatmentCase.findUniqueOrThrow({ where: { id: tc.id } });
    expect(after.materialCost).toBe(2 * 6_800_000 + 4 * 14_000 + 4 * 6_000);
    // TC-08: không thể xuất cùng serial lần nữa
    const tc2 = await prisma.treatmentCase.create({ data: { caseNo: 'XC2', branchId: f.branch.id, patientId: tc.patientId, procedureId: tc.procedureId, doctorId: f.manager.id, toothNos: ['11'], status: 'IN_PROGRESS', warehouseId: f.main.id } });
    await expect(confirmCaseIssue({ caseId: tc2.id, lines: [{ itemId: f.anest.id, actualQty: 2 }, { itemId: f.glove.id, actualQty: 2 }], implants: [{ toothNo: '11', serialNo: 'SN1' }] }, f.creator.id)).rejects.toMatchObject({ code: 'SERIAL_UNAVAILABLE' });
  });

  it('TC-07 chênh lệch vượt dung sai bắt buộc lý do', async () => {
    await opening(f, f.implant.id, 2, 1, 'LI', days(700), ['SN1', 'SN2']);
    await opening(f, f.anest.id, 20, 1, 'A', days(400));
    await opening(f, f.glove.id, 20, 1, 'G', days(400));
    const tc = await implantCase();
    const input = { caseId: tc.id, lines: [{ itemId: f.anest.id, actualQty: 6, reason: '' }, { itemId: f.glove.id, actualQty: 3 }], implants: [{ toothNo: '36', serialNo: 'SN1' }, { toothNo: '46', serialNo: 'SN2' }] };
    await expect(confirmCaseIssue(input, f.creator.id)).rejects.toMatchObject({ code: 'VALIDATION' });
    input.lines[0]!.reason = 'Ca phức tạp';
    await expect(confirmCaseIssue(input, f.creator.id)).resolves.toMatchObject({ status: 'POSTED' });
  });

  it('TC-09 20 phiếu xuất đồng thời khi tồn = 5 → đúng 5 thành công, tồn = 0', async () => {
    await opening(f, f.glove.id, 5, 6_000, 'G', days(900));
    const lot = await prisma.lot.findFirstOrThrow({ where: { lotNo: 'G' } });
    const ids: string[] = [];
    for (let i = 0; i < 20; i++) {
      const d = await prisma.$transaction(async (tx) => tx.stockDocument.create({ data: { docNo: await nextDocNo(tx, 'XN', 'CN01', new Date()), type: 'ISSUE_INTERNAL', branchId: f.branch.id, warehouseId: f.main.id, docDate: new Date(), createdById: f.creator.id, lines: { create: [{ itemId: f.glove.id, lotId: lot.id, uom: 'cái', qty: 1, baseQty: 1 }] } } }));
      ids.push(d.id);
    }
    const results = await Promise.allSettled(ids.map((id) => prisma.$transaction((tx) => postDocument(tx, id, f.creator.id), { timeout: 30_000 })));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const insufficient = results.filter((r) => r.status === 'rejected' && (r.reason as { code?: string }).code === 'INSUFFICIENT_STOCK').length;
    expect(ok).toBe(5);
    expect(insufficient).toBe(15);
    expect(await balance(f.glove.id)).toBe(0);
  });
});

describe('Đơn Labo', () => {
  it('TC-13 vòng đời đầy đủ + TC-14 chuyển sai bị chặn; gắn cho khách cộng labCost vào ca', async () => {
    const patient = await prisma.patient.create({ data: { code: 'BN2', fullName: 'Trần Thị Hoa' } });
    const proc = await prisma.procedure.create({ data: { code: 'M', name: 'Mão' } });
    const tc = await prisma.treatmentCase.create({ data: { caseNo: 'XC9', branchId: f.branch.id, patientId: patient.id, procedureId: proc.id, doctorId: f.manager.id } });
    const lab = await prisma.lab.create({ data: { code: 'L', name: 'Labo' } });
    const o = await prisma.labOrder.create({ data: { orderNo: 'LB1', branchId: f.branch.id, labId: lab.id, patientId: patient.id, caseId: tc.id, doctorId: f.manager.id, dueDate: days(5), totalPrice: 1_800_000 } });
    const staff = { id: f.manager.id, type: 'STAFF' as const };
    await expect(transitionLabOrder(o.id, 'DELIVERED', staff)).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    for (const s of ['SENT', 'RECEIVED_BY_LAB', 'IN_PRODUCTION', 'FINISHING', 'DELIVERED', 'ACCEPTED', 'SEATED'] as const) await transitionLabOrder(o.id, s, staff);
    expect(await prisma.labOrderEvent.count({ where: { labOrderId: o.id } })).toBe(7);
    expect((await prisma.treatmentCase.findUniqueOrThrow({ where: { id: tc.id } })).labCost).toBe(1_800_000);
  });
});
