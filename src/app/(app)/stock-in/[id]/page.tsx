import { notFound } from 'next/navigation';
import { requireUser, assertPermission, can } from '@/server/auth';
import { prisma } from '@/server/db';
import { fmtDate } from '@/lib/format';
import { ReceiptForm } from '../ReceiptForm';
import { receiptFormData } from '../data';

export default async function ReceiptPage({ params, searchParams }: { params: { id: string }; searchParams: { saved?: string } }) {
  const user = await requireUser();
  const doc = await prisma.stockDocument.findUnique({ where: { id: params.id }, include: { lines: { orderBy: { sortOrder: 'asc' } } } });
  if (!doc || doc.type !== 'RECEIPT') notFound();
  assertPermission(user, 'stock.view', doc.branchId);
  const d = await receiptFormData(doc.branchId);
  const editable = (doc.status === 'DRAFT' || doc.status === 'REJECTED') && can(user, 'stock_in.create');
  return (
    <ReceiptForm key={`${doc.id}-${doc.version}`} flash={searchParams.saved} id={doc.id} docNo={doc.docNo} status={doc.status} editable={editable} showCost={can(user, 'cost.view')} {...d}
      header={{ supplierId: doc.supplierId ?? '', warehouseId: doc.warehouseId, docDate: fmtDate(doc.docDate), invoiceNo: doc.invoiceNo ?? '', invoiceDate: fmtDate(doc.invoiceDate), vatRate: String(doc.lines[0]?.vatRate ?? 5), note: doc.note ?? '' }}
      lines={doc.lines.map((l) => ({ itemId: l.itemId, uom: l.uom, qty: String(Number(l.qty)), unitPrice: String(l.unitPrice ?? 0), discount: String(l.discount), lotNo: l.lotNo ?? '', expiryDate: fmtDate(l.expiryDate), serialNos: l.serialNos }))} />
  );
}
