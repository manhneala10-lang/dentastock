import { prisma } from '@/server/db';
import type { ItemOpt } from './ReceiptForm';

export async function receiptFormData(branchId: string) {
  const [suppliers, warehouses, items] = await Promise.all([
    prisma.supplier.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
    prisma.warehouse.findMany({ where: { branchId, isActive: true, type: { in: ['MAIN', 'SUB'] } }, orderBy: { code: 'asc' } }),
    prisma.item.findMany({ where: { isActive: true }, include: { uoms: true }, orderBy: { sku: 'asc' } }),
  ]);
  const itemOpts: ItemOpt[] = items.map((i) => ({ id: i.id, sku: i.sku, name: i.name, baseUom: i.baseUom, trackingType: i.trackingType, hasExpiry: i.hasExpiry, uoms: i.uoms.map((u) => ({ uom: u.uom, factor: Number(u.factor) })) }));
  return {
    suppliers: suppliers.map((s) => ({ id: s.id, code: s.code, name: s.name, paymentTermDays: s.paymentTermDays })),
    warehouses: warehouses.map((w) => ({ id: w.id, code: w.code, name: w.name })),
    items: itemOpts,
  };
}
