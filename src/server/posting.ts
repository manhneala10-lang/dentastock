/**
 * Ghi sổ chứng từ kho — nơi DUY NHẤT được thay đổi StockBalance (SRS 10.3 quy tắc 1, luồng 5.3).
 * Mọi thao tác chạy trong một transaction, khóa dòng StockBalance / ItemCost bằng SELECT … FOR UPDATE.
 */
import { Prisma, type DocType } from '@prisma/client';
import { prisma, type Tx } from './db';
import { audit } from './audit';
import { DomainError } from '@/lib/errors';
import { applyIssue, applyReceipt, receiptLineValue, round3 } from '@/domain/stock/costing';
import { lotBlockedReason } from '@/domain/stock/fefo';

const INBOUND: DocType[] = ['RECEIPT', 'OPENING', 'TRANSFER_IN'];
const OUTBOUND: DocType[] = ['ISSUE_CASE', 'ISSUE_INTERNAL', 'SCRAP', 'PURCHASE_RETURN', 'TRANSFER_OUT'];
const num = (d: Prisma.Decimal | number | null | undefined) => (d === null || d === undefined ? 0 : round3(Number(d.toString())));

export async function assertPeriodOpen(tx: Tx, date: Date) {
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const lock = await tx.periodLock.findUnique({ where: { month } });
  if (lock) throw new DomainError('PERIOD_LOCKED', `Kỳ ${month} đã khóa, không thể ghi sổ chứng từ trong kỳ này`, 422);
}

async function lockItemCost(tx: Tx, branchId: string, itemId: string) {
  await tx.$executeRaw`INSERT INTO "ItemCost" ("branchId","itemId","qty","value","avgCost","updatedAt") VALUES (${branchId}, ${itemId}, 0, 0, 0, now()) ON CONFLICT DO NOTHING`;
  const rows = await tx.$queryRaw<{ qty: Prisma.Decimal; value: bigint }[]>`SELECT "qty","value" FROM "ItemCost" WHERE "branchId"=${branchId} AND "itemId"=${itemId} FOR UPDATE`;
  return { qty: num(rows[0]!.qty), value: Number(rows[0]!.value) };
}

async function lockBalance(tx: Tx, warehouseId: string, itemId: string, lotId: string, createIfMissing: boolean) {
  if (createIfMissing) {
    await tx.$executeRaw`INSERT INTO "StockBalance" ("warehouseId","itemId","lotId","qty","reservedQty","avgCost","updatedAt") VALUES (${warehouseId}, ${itemId}, ${lotId}, 0, 0, 0, now()) ON CONFLICT DO NOTHING`;
  }
  const rows = await tx.$queryRaw<{ qty: Prisma.Decimal }[]>`SELECT "qty" FROM "StockBalance" WHERE "warehouseId"=${warehouseId} AND "itemId"=${itemId} AND "lotId"=${lotId} FOR UPDATE`;
  return rows[0] ? num(rows[0].qty) : null;
}

/** Ghi sổ một chứng từ đã đủ điều kiện. Gọi bên trong transaction. */
export async function postDocument(tx: Tx, documentId: string, userId: string) {
  const doc = await tx.stockDocument.findUnique({ where: { id: documentId }, include: { lines: { orderBy: [{ itemId: 'asc' }, { lotId: 'asc' }] } } });
  if (!doc) throw new DomainError('NOT_FOUND', 'Không tìm thấy chứng từ', 404);
  if (!['DRAFT', 'APPROVED', 'PENDING_APPROVAL'].includes(doc.status)) {
    throw new DomainError('INVALID_STATE', 'Chứng từ không ở trạng thái có thể ghi sổ', 409);
  }
  await assertPeriodOpen(tx, doc.docDate);
  const wh = await tx.warehouse.findUniqueOrThrow({ where: { id: doc.warehouseId } });
  const today = new Date();
  const isIn = INBOUND.includes(doc.type) || (doc.type === 'ADJUSTMENT' && doc.lines.every((l) => num(l.baseQty) > 0));
  const isOut = OUTBOUND.includes(doc.type) || (doc.type === 'ADJUSTMENT' && !isIn);
  let totalAmount = 0;
  let caseMaterialCost = 0;

  for (const line of doc.lines) {
    const item = await tx.item.findUniqueOrThrow({ where: { id: line.itemId } });
    const baseQty = Math.abs(num(line.baseQty));
    if (baseQty <= 0) continue;

    if (isIn) {
      // --- Lô ---
      let lotId = line.lotId ?? '';
      if (!lotId && line.lotNo) {
        const lot = await tx.lot.upsert({
          where: { itemId_lotNo: { itemId: item.id, lotNo: line.lotNo } },
          update: {},
          create: { itemId: item.id, lotNo: line.lotNo, expiryDate: line.expiryDate },
        });
        lotId = lot.id;
      }
      if (item.hasExpiry && !lotId) throw new DomainError('LOT_REQUIRED', `${item.name}: bắt buộc nhập số lô và hạn dùng`, 422);
      // --- Serial ---
      if (item.trackingType === 'SERIAL') {
        if (line.serialNos.length !== baseQty) {
          throw new DomainError('SERIAL_COUNT_MISMATCH', `${item.name}: số serial (${line.serialNos.length}) phải bằng số lượng (${baseQty})`, 422);
        }
        for (const sn of line.serialNos) {
          const exists = await tx.serial.findUnique({ where: { itemId_serialNo: { itemId: item.id, serialNo: sn } } });
          if (exists) throw new DomainError('SERIAL_DUPLICATE', `Serial ${sn} đã tồn tại`, 409);
          await tx.serial.create({ data: { itemId: item.id, lotId: lotId || null, serialNo: sn, warehouseId: wh.id, status: 'IN_STOCK' } });
        }
      }
      const value = doc.type === 'TRANSFER_IN' || doc.type === 'ADJUSTMENT'
        ? Math.round(baseQty * (line.unitCost ?? 0))
        : receiptLineValue(num(line.qty), line.unitPrice ?? 0, line.discount);
      totalAmount += value;
      const cost = await lockItemCost(tx, wh.branchId, item.id);
      const next = applyReceipt(cost, baseQty, value);
      await tx.itemCost.update({ where: { branchId_itemId: { branchId: wh.branchId, itemId: item.id } }, data: { qty: next.qty, value: BigInt(next.value), avgCost: next.avgCost } });
      const bal = (await lockBalance(tx, wh.id, item.id, lotId, true))!;
      const newBal = round3(bal + baseQty);
      await tx.stockBalance.update({ where: { warehouseId_itemId_lotId: { warehouseId: wh.id, itemId: item.id, lotId } }, data: { qty: newBal, avgCost: next.avgCost } });
      const unitCost = Math.round(value / baseQty);
      await tx.stockDocumentLine.update({ where: { id: line.id }, data: { lotId: lotId || null, unitCost } });
      await tx.stockLedger.create({
        data: { documentId: doc.id, lineId: line.id, warehouseId: wh.id, itemId: item.id, lotId: lotId || null, qtyIn: baseQty, unitCost, valueIn: value, balanceQty: newBal, avgCostAfter: next.avgCost },
      });
    } else if (isOut) {
      const lotId = line.lotId ?? '';
      if (lotId) {
        const lot = await tx.lot.findUniqueOrThrow({ where: { id: lotId } });
        // Phiếu hủy được phép xuất lô hết hạn / thu hồi; các loại khác bị chặn tuyệt đối (FR-C05)
        const blocked = doc.type === 'SCRAP' ? null : lotBlockedReason(lot, today);
        if (blocked) throw new DomainError('LOT_BLOCKED', `${item.name} – lô ${lot.lotNo}: ${blocked}`, 422);
      } else if (item.hasExpiry) {
        throw new DomainError('LOT_REQUIRED', `${item.name}: phải chọn lô khi xuất`, 422);
      }
      if (line.serialId) {
        const s = await tx.serial.findUniqueOrThrow({ where: { id: line.serialId } });
        if (s.status !== 'IN_STOCK' && !(s.status === 'RESERVED' && s.caseId === doc.caseId)) {
          throw new DomainError('SERIAL_UNAVAILABLE', `Serial ${s.serialNo} không còn trong kho`, 409);
        }
        if (s.warehouseId !== wh.id) throw new DomainError('SERIAL_WRONG_WAREHOUSE', `Serial ${s.serialNo} không nằm ở kho xuất`, 409);
      } else if (item.trackingType === 'SERIAL') {
        throw new DomainError('SERIAL_REQUIRED', `${item.name}: phải chọn serial khi xuất`, 422);
      }
      const bal = await lockBalance(tx, wh.id, item.id, lotId, false);
      if (bal === null || bal + 1e-9 < baseQty) {
        throw new DomainError('INSUFFICIENT_STOCK', `Tồn không đủ: ${item.name} cần ${baseQty}, còn ${bal ?? 0}`, 422);
      }
      const cost = await lockItemCost(tx, wh.branchId, item.id);
      const next = applyIssue(cost, baseQty);
      await tx.itemCost.update({ where: { branchId_itemId: { branchId: wh.branchId, itemId: item.id } }, data: { qty: next.qty, value: BigInt(next.value), avgCost: next.qty > 0 ? Math.round(next.value / next.qty) : next.unitCost } });
      const newBal = round3(bal - baseQty);
      await tx.stockBalance.update({ where: { warehouseId_itemId_lotId: { warehouseId: wh.id, itemId: item.id, lotId } }, data: { qty: newBal } });
      await tx.stockDocumentLine.update({ where: { id: line.id }, data: { unitCost: next.unitCost } });
      await tx.stockLedger.create({
        data: { documentId: doc.id, lineId: line.id, warehouseId: wh.id, itemId: item.id, lotId: lotId || null, serialId: line.serialId, qtyOut: baseQty, unitCost: next.unitCost, valueOut: next.outValue, balanceQty: newBal, avgCostAfter: next.unitCost },
      });
      totalAmount += next.outValue;
      caseMaterialCost += next.outValue;
      if (line.serialId) {
        if (doc.type === 'ISSUE_CASE') {
          const tc = doc.caseId ? await tx.treatmentCase.findUnique({ where: { id: doc.caseId } }) : null;
          await tx.serial.update({ where: { id: line.serialId }, data: { status: 'USED', warehouseId: null, caseId: doc.caseId, patientId: tc?.patientId, toothNo: line.toothNo, usedAt: new Date() } });
        } else {
          await tx.serial.update({ where: { id: line.serialId }, data: { status: doc.type === 'SCRAP' ? 'SCRAPPED' : 'RETURNED', warehouseId: null } });
        }
      }
    }
  }

  const posted = await tx.stockDocument.update({
    where: { id: doc.id },
    data: { status: 'POSTED', postedAt: new Date(), totalAmount, version: { increment: 1 } },
  });

  if (doc.type === 'RECEIPT' && doc.supplierId) {
    const sup = await tx.supplier.findUniqueOrThrow({ where: { id: doc.supplierId } });
    const base = doc.invoiceDate ?? doc.docDate;
    await tx.payable.create({
      data: { partyType: 'SUPPLIER', partyId: sup.id, sourceType: 'StockDocument', sourceId: doc.id, branchId: doc.branchId, amount: totalAmount + doc.vatAmount, dueDate: new Date(base.getTime() + sup.paymentTermDays * 86_400_000) },
    });
  }
  if (doc.type === 'ISSUE_CASE' && doc.caseId) {
    const agg = await tx.stockLedger.aggregate({ _sum: { valueOut: true }, where: { documentId: { in: (await tx.stockDocument.findMany({ where: { caseId: doc.caseId, type: 'ISSUE_CASE', status: 'POSTED' }, select: { id: true } })).map((d) => d.id) } } });
    await tx.treatmentCase.update({ where: { id: doc.caseId }, data: { materialCost: agg._sum.valueOut ?? caseMaterialCost } });
  }
  await audit(tx, userId, 'POST', 'StockDocument', doc.id, { status: doc.status }, { status: 'POSTED', totalAmount });
  return posted;
}

/** Gửi chứng từ: cần duyệt → chờ duyệt; không thì ghi sổ ngay (SRS 5.1). */
export async function submitDocument(documentId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.stockDocument.findUniqueOrThrow({ where: { id: documentId } });
    if (doc.status !== 'DRAFT') throw new DomainError('INVALID_STATE', 'Chỉ gửi được chứng từ nháp', 409);
    if (doc.needsApproval) {
      const d = await tx.stockDocument.update({ where: { id: doc.id }, data: { status: 'PENDING_APPROVAL', version: { increment: 1 } } });
      await audit(tx, userId, 'SUBMIT', 'StockDocument', doc.id, { status: 'DRAFT' }, { status: 'PENDING_APPROVAL' });
      return d;
    }
    return postDocument(tx, doc.id, userId);
  }, { timeout: 30_000 });
}

/** Duyệt: người tạo không được tự duyệt (BR-AUTH-03). */
export async function approveDocument(documentId: string, approverId: string) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.stockDocument.findUniqueOrThrow({ where: { id: documentId } });
    if (doc.status !== 'PENDING_APPROVAL') throw new DomainError('INVALID_STATE', 'Chứng từ không chờ duyệt', 409);
    if (doc.createdById === approverId) throw new DomainError('SELF_APPROVAL', 'Người tạo chứng từ không được tự duyệt', 403);
    await tx.stockDocument.update({ where: { id: doc.id }, data: { status: 'APPROVED', approvedById: approverId, approvedAt: new Date() } });
    await audit(tx, approverId, 'APPROVE', 'StockDocument', doc.id);
    return postDocument(tx, doc.id, approverId);
  }, { timeout: 30_000 });
}

export async function rejectDocument(documentId: string, approverId: string, reason: string) {
  if (!reason.trim()) throw new DomainError('REASON_REQUIRED', 'Bắt buộc nhập lý do từ chối', 422);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.stockDocument.findUniqueOrThrow({ where: { id: documentId } });
    if (doc.status !== 'PENDING_APPROVAL') throw new DomainError('INVALID_STATE', 'Chứng từ không chờ duyệt', 409);
    if (doc.createdById === approverId) throw new DomainError('SELF_APPROVAL', 'Người tạo chứng từ không được tự duyệt', 403);
    const d = await tx.stockDocument.update({ where: { id: doc.id }, data: { status: 'REJECTED', approvalReason: reason } });
    await audit(tx, approverId, 'REJECT', 'StockDocument', doc.id, null, { reason });
    return d;
  });
}
