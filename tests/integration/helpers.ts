import bcrypt from 'bcryptjs';
import { prisma } from '@/server/db';
import { postDocument } from '@/server/posting';
import { nextDocNo } from '@/server/sequence';

export async function resetDb() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(',')} RESTART IDENTITY CASCADE`);
}

export async function fixture() {
  await resetDb();
  const branch = await prisma.branch.create({ data: { code: 'CN01', name: 'Test' } });
  const main = await prisma.warehouse.create({ data: { branchId: branch.id, code: 'CN01-MAIN', name: 'Kho tổng', type: 'MAIN' } });
  const hash = await bcrypt.hash('x', 4);
  const creator = await prisma.user.create({ data: { email: 'wh@t', fullName: 'Thủ kho', passwordHash: hash } });
  const manager = await prisma.user.create({ data: { email: 'bm@t', fullName: 'Quản lý', passwordHash: hash } });
  const cat = await prisma.itemCategory.create({ data: { code: 'X', name: 'X' } });
  const glove = await prisma.item.create({ data: { sku: 'G', name: 'Găng tay', categoryId: cat.id, baseUom: 'cái', trackingType: 'LOT', uoms: { create: [{ uom: 'hộp', factor: 50 }] } } });
  const anest = await prisma.item.create({ data: { sku: 'T', name: 'Thuốc tê', categoryId: cat.id, baseUom: 'ống', trackingType: 'LOT' } });
  const implant = await prisma.item.create({ data: { sku: 'I', name: 'Implant', categoryId: cat.id, baseUom: 'cái', trackingType: 'SERIAL', isImplant: true } });
  const supplier = await prisma.supplier.create({ data: { code: 'S', name: 'NCC', paymentTermDays: 30 } });
  return { branch, main, creator, manager, glove, anest, implant, supplier };
}

export async function opening(f: Awaited<ReturnType<typeof fixture>>, itemId: string, qty: number, price: number, lotNo: string, expiry: Date | null, serialNos: string[] = []) {
  return prisma.$transaction(async (tx) => {
    const docNo = await nextDocNo(tx, 'DK', 'CN01', new Date());
    const doc = await tx.stockDocument.create({
      data: { docNo, type: 'OPENING', branchId: f.branch.id, warehouseId: f.main.id, docDate: new Date(), createdById: f.creator.id,
        lines: { create: [{ itemId, uom: 'x', qty, baseQty: qty, unitPrice: price, lotNo, expiryDate: expiry, serialNos }] } },
    });
    return postDocument(tx, doc.id, f.creator.id);
  });
}

export const days = (n: number) => new Date(Date.now() + n * 86_400_000);
export const pad = (n: number) => String(n).padStart(2, '0');
export const vn = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
