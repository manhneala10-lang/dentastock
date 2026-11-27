/** Truy vấn đọc cho các màn hình SC-02, SC-21, SC-25. */
import { prisma } from './db';
import { daysBetween, initials } from '@/lib/format';
import { labRisk } from '@/domain/lab/risk';
import type { LabStatus } from '@/domain/lab/stateMachine';

export async function branchWarehouses(branchId: string) {
  return prisma.warehouse.findMany({ where: { branchId, isActive: true }, orderBy: { code: 'asc' } });
}

/** Tồn theo vật tư trong chi nhánh, kèm chi tiết lô/serial. Khả dụng = tồn − giữ chỗ − kho cách ly. */
export async function stockOverview(branchId: string, opts: { warehouseId?: string; categoryId?: string; q?: string; status?: string } = {}) {
  const whs = await branchWarehouses(branchId);
  const whIds = opts.warehouseId ? [opts.warehouseId] : whs.map((w) => w.id);
  const quarantine = new Set(whs.filter((w) => w.type === 'QUARANTINE').map((w) => w.id));
  const q = opts.q?.trim();
  const items = await prisma.item.findMany({
    where: {
      isActive: true,
      ...(opts.categoryId ? { categoryId: opts.categoryId } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }, { barcode: q }] } : {}),
    },
    include: { category: true },
    orderBy: { sku: 'asc' },
  });
  const balances = await prisma.stockBalance.findMany({ where: { warehouseId: { in: whIds }, itemId: { in: items.map((i) => i.id) } } });
  const lots = await prisma.lot.findMany({ where: { id: { in: balances.map((b) => b.lotId).filter(Boolean) } } });
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const costs = await prisma.itemCost.findMany({ where: { branchId, itemId: { in: items.map((i) => i.id) } } });
  const costBy = new Map(costs.map((c) => [c.itemId, c.avgCost]));
  const rules = await prisma.reorderRule.findMany({ where: { warehouseId: { in: whs.map((w) => w.id) } } });
  const serials = await prisma.serial.findMany({ where: { warehouseId: { in: whIds }, status: { in: ['IN_STOCK', 'RESERVED'] } } });
  const whCode = new Map(whs.map((w) => [w.id, w.code]));
  const today = new Date();

  const rows = items.map((item) => {
    const bs = balances.filter((b) => b.itemId === item.id && Number(b.qty) > 0);
    const onHand = bs.reduce((s, b) => s + Number(b.qty), 0);
    const reserved = bs.reduce((s, b) => s + Number(b.reservedQty), 0) + serials.filter((s) => s.itemId === item.id && s.status === 'RESERVED').length;
    const quarantined = bs.filter((b) => quarantine.has(b.warehouseId)).reduce((s, b) => s + Number(b.qty), 0);
    const available = onHand - reserved - quarantined;
    const rule = rules.filter((r) => r.itemId === item.id);
    const min = rule.reduce((s, r) => s + Number(r.minQty), 0);
    const max = rule.reduce((s, r) => s + Number(r.maxQty), 0);
    const avg = costBy.get(item.id) ?? 0;
    const lotRows = bs.map((b) => {
      const lot = lotById.get(b.lotId);
      const days = lot?.expiryDate ? daysBetween(today, lot.expiryDate) : null;
      return { warehouse: whCode.get(b.warehouseId) ?? '', lotNo: lot?.lotNo ?? '—', expiryDate: lot?.expiryDate ?? null, days, qty: Number(b.qty), quarantined: quarantine.has(b.warehouseId) };
    });
    const serialRows = serials.filter((s) => s.itemId === item.id).map((s) => ({ serialNo: s.serialNo, lotNo: s.lotId ? lotById.get(s.lotId)?.lotNo ?? '' : '', expiryDate: s.lotId ? lotById.get(s.lotId)?.expiryDate ?? null : null, warehouse: whCode.get(s.warehouseId ?? '') ?? '', status: s.status, caseId: s.caseId }));
    const expired = lotRows.some((l) => l.days !== null && l.days < 0);
    const nearExpiry = lotRows.some((l) => l.days !== null && l.days >= 0 && l.days <= 30);
    let status: { key: string; label: string; tone: string };
    if (expired) status = { key: 'expired', label: 'Lô hết hạn', tone: 'red' };
    else if (onHand <= 0) status = { key: min > 0 ? 'below' : 'out', label: 'Hết hàng', tone: 'red' };
    else if (min > 0 && available < min) status = { key: 'below', label: 'Dưới min', tone: 'red' };
    else if (quarantined > 0) status = { key: 'quarantine', label: `Cách ly ${quarantined}`, tone: 'gry' };
    else if (nearExpiry) status = { key: 'near', label: 'Lô cận hạn', tone: 'amb' };
    else status = { key: 'ok', label: 'Bình thường', tone: 'grn' };
    return { item, onHand, available, min, max, avg, value: Math.round(onHand * avg), lots: lotRows, serials: serialRows, status, expired, nearExpiry };
  });
  const counts = {
    all: rows.length,
    below: rows.filter((r) => r.status.key === 'below').length,
    near: rows.filter((r) => r.nearExpiry).length,
    expired: rows.filter((r) => r.expired).length,
  };
  const filtered = rows.filter((r) => {
    if (opts.status === 'below') return r.status.key === 'below';
    if (opts.status === 'near') return r.nearExpiry;
    if (opts.status === 'expired') return r.expired;
    return true;
  });
  return { rows: filtered, counts, totalValue: filtered.reduce((s, r) => s + r.value, 0), warehouses: whs };
}

export async function labBoard(branchId: string, now = new Date()) {
  const orders = await prisma.labOrder.findMany({
    where: { branchId, status: { notIn: ['SEATED', 'CANCELLED'] } },
    include: { lab: true, patient: true, items: true },
    orderBy: { dueDate: 'asc' },
  });
  return orders.map((o) => ({
    ...o,
    patientLabel: `${initials(o.patient.fullName)} – ${o.patient.code}`,
    risk: labRisk({ status: o.status as LabStatus, dueDate: o.dueDate, appointmentAt: o.appointmentAt }, now),
    summary: o.items.map((i) => (i.toothNos.length ? `${i.serviceName} · ${i.toothNos.join(', ')}` : i.serviceName)).join('; '),
  }));
}

export async function dashboard(branchId: string, userId: string) {
  const stock = await stockOverview(branchId);
  const totalValueAgg = await prisma.itemCost.aggregate({ where: { branchId }, _sum: { value: true } });
  const today = new Date();
  const lots30 = stock.rows.flatMap((r) => r.lots.filter((l) => l.days !== null && l.days >= 0 && l.days <= 30).map((l) => ({ ...l, item: r.item, value: Math.round(l.qty * r.avg) })));
  const expiredLots = stock.rows.flatMap((r) => r.lots.filter((l) => l.days !== null && l.days < 0));
  const below = stock.rows.filter((r) => r.status.key === 'below');
  const board = await labBoard(branchId, today);
  const atRisk = board.filter((o) => o.risk.level === 'RED' || o.risk.level === 'AMBER');
  const pending = await prisma.stockDocument.findMany({ where: { branchId, status: 'PENDING_APPROVAL', NOT: { createdById: userId } }, orderBy: { createdAt: 'asc' } });
  const casesToIssue = await prisma.treatmentCase.count({ where: { branchId, status: { in: ['IN_PROGRESS', 'PLANNED'] }, performedAt: { lte: today } } });
  return {
    totalValue: Number(totalValueAgg._sum.value ?? 0),
    itemCount: stock.counts.all,
    warehouseCount: stock.warehouses.length,
    below,
    lots30: lots30.sort((a, b) => (a.days ?? 0) - (b.days ?? 0)),
    expiredLotCount: expiredLots.length,
    atRisk,
    board,
    pending,
    casesToIssue,
  };
}
