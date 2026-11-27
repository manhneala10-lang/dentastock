/** Phiếu nhập kho từ nhà cung cấp (FR-B01, FR-B02). */
import { z } from 'zod';
import { prisma } from './db';
import { audit } from './audit';
import { nextDocNo } from './sequence';
import { DomainError } from '@/lib/errors';
import { daysBetween, parseDate } from '@/lib/format';
import { round3 } from '@/domain/stock/costing';

export const receiptLineSchema = z.object({
  itemId: z.string().min(1),
  uom: z.string().min(1),
  qty: z.coerce.number().positive('Số lượng phải lớn hơn 0'),
  unitPrice: z.coerce.number().int().min(0),
  discount: z.coerce.number().int().min(0).default(0),
  lotNo: z.string().trim().optional().default(''),
  expiryDate: z.string().trim().optional().default(''),
  serialNos: z.array(z.string().trim().min(1)).default([]),
});
export const receiptSchema = z.object({
  id: z.string().optional(),
  supplierId: z.string().min(1, 'Chọn nhà cung cấp'),
  warehouseId: z.string().min(1, 'Chọn kho nhập'),
  docDate: z.string().min(1),
  invoiceNo: z.string().trim().optional().default(''),
  invoiceDate: z.string().trim().optional().default(''),
  vatRate: z.coerce.number().min(0).max(20).default(5),
  note: z.string().optional().default(''),
  lines: z.array(receiptLineSchema).min(1, 'Phiếu phải có ít nhất 1 dòng'),
});
export type ReceiptInput = z.infer<typeof receiptSchema>;

export interface LineCheck {
  level: 'ok' | 'warn' | 'error';
  label: string;
  message?: string;
}

const APPROVAL_THRESHOLD = 20_000_000;

/** Kiểm tra theo BR của FR-B01; trả lỗi chặn và cảnh báo cần duyệt. */
export async function checkReceipt(input: ReceiptInput, today = new Date()) {
  const items = await prisma.item.findMany({ where: { id: { in: input.lines.map((l) => l.itemId) } }, include: { uoms: true } });
  const byId = new Map(items.map((i) => [i.id, i]));
  const checks: LineCheck[] = [];
  const errors: string[] = [];
  const approvals: string[] = [];
  let goods = 0;
  input.lines.forEach((l, idx) => {
    const item = byId.get(l.itemId);
    const n = idx + 1;
    if (!item) {
      errors.push(`Dòng ${n}: vật tư không tồn tại`);
      checks.push({ level: 'error', label: 'Không rõ vật tư' });
      return;
    }
    const factor = l.uom === item.baseUom ? 1 : Number(item.uoms.find((u) => u.uom === l.uom)?.factor ?? NaN);
    if (!Number.isFinite(factor)) errors.push(`Dòng ${n}: đơn vị "${l.uom}" chưa khai báo quy đổi`);
    const baseQty = round3(l.qty * (factor || 1));
    goods += Math.round(l.qty * l.unitPrice) - l.discount;
    const exp = parseDate(l.expiryDate);
    if (item.hasExpiry) {
      if (!l.lotNo || !exp) {
        errors.push(`Dòng ${n}: bắt buộc nhập số lô và hạn dùng`);
        checks.push({ level: 'error', label: 'Thiếu lô / hạn' });
        return;
      }
      const days = daysBetween(today, exp);
      if (days < 0) {
        errors.push(`Dòng ${n}: hạn dùng đã qua, không được nhập`);
        checks.push({ level: 'error', label: 'Đã hết hạn' });
        return;
      }
      if (days < item.minExpiryDaysOnReceipt) {
        approvals.push(`Dòng ${n} có hạn dùng còn ${days} ngày, dưới ngưỡng ${item.minExpiryDaysOnReceipt} ngày`);
        checks.push({ level: 'warn', label: `Hạn còn ${days} ngày` });
        return;
      }
    }
    if (item.trackingType === 'SERIAL') {
      const have = l.serialNos.length;
      if (have !== baseQty) {
        errors.push(`Dòng ${n} còn thiếu ${Math.max(0, baseQty - have)} serial. Quét thêm hoặc giảm số lượng.`);
        checks.push({ level: 'warn', label: `${have}/${baseQty} serial · thiếu ${Math.max(0, baseQty - have)}` });
        return;
      }
      const dup = new Set(l.serialNos).size !== l.serialNos.length;
      if (dup) errors.push(`Dòng ${n}: serial bị trùng`);
      checks.push({ level: dup ? 'error' : 'ok', label: `${have}/${baseQty} serial` });
      return;
    }
    checks.push({ level: 'ok', label: 'Đủ' });
  });
  if (goods >= APPROVAL_THRESHOLD) approvals.push(`Giá trị phiếu từ ${APPROVAL_THRESHOLD.toLocaleString('vi-VN')} đ cần Quản lý chi nhánh duyệt`);
  const vat = Math.round((goods * input.vatRate) / 100);
  return { checks, errors, approvals, goods, vat, total: goods + vat };
}

/** Lưu nháp (tạo mới hoặc cập nhật). Chưa ảnh hưởng tồn kho. */
export async function saveReceiptDraft(raw: unknown, userId: string) {
  const input = receiptSchema.parse(raw);
  const wh = await prisma.warehouse.findUniqueOrThrow({ where: { id: input.warehouseId }, include: { branch: true } });
  const check = await checkReceipt(input);
  const items = await prisma.item.findMany({ where: { id: { in: input.lines.map((l) => l.itemId) } }, include: { uoms: true } });
  const byId = new Map(items.map((i) => [i.id, i]));
  const docDate = parseDate(input.docDate) ?? new Date();
  const lines = input.lines.map((l, i) => {
    const item = byId.get(l.itemId)!;
    const factor = l.uom === item.baseUom ? 1 : Number(item.uoms.find((u) => u.uom === l.uom)?.factor ?? 1);
    return {
      itemId: l.itemId, uom: l.uom, qty: l.qty, baseQty: round3(l.qty * factor), unitPrice: l.unitPrice, discount: l.discount,
      lotNo: l.lotNo || null, expiryDate: parseDate(l.expiryDate), serialNos: l.serialNos, vatRate: input.vatRate, sortOrder: i,
    };
  });
  return prisma.$transaction(async (tx) => {
    const data = {
      supplierId: input.supplierId, warehouseId: wh.id, branchId: wh.branchId, docDate,
      invoiceNo: input.invoiceNo || null, invoiceDate: parseDate(input.invoiceDate), note: input.note || null,
      totalAmount: check.goods, vatAmount: check.vat, needsApproval: check.approvals.length > 0, approvalReason: check.approvals.join('; ') || null,
    };
    if (input.id) {
      const existing = await tx.stockDocument.findUniqueOrThrow({ where: { id: input.id } });
      if (existing.status !== 'DRAFT' && existing.status !== 'REJECTED') throw new DomainError('INVALID_STATE', 'Chỉ sửa được phiếu nháp', 409);
      await tx.stockDocumentLine.deleteMany({ where: { documentId: existing.id } });
      const doc = await tx.stockDocument.update({ where: { id: existing.id }, data: { ...data, status: 'DRAFT', version: { increment: 1 }, lines: { create: lines } } });
      await audit(tx, userId, 'UPDATE', 'StockDocument', doc.id);
      return { doc, check };
    }
    const docNo = await nextDocNo(tx, 'NK', wh.branch.code, docDate);
    const doc = await tx.stockDocument.create({ data: { ...data, docNo, type: 'RECEIPT', createdById: userId, lines: { create: lines } } });
    await audit(tx, userId, 'CREATE', 'StockDocument', doc.id, null, { docNo });
    return { doc, check };
  });
}
