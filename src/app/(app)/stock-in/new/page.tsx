import { requireUser, assertPermission, can } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { fmtDate } from '@/lib/format';
import { ReceiptForm } from '../ReceiptForm';
import { receiptFormData } from '../data';

export default async function NewReceiptPage() {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  assertPermission(user, 'stock_in.create', branch.id);
  const d = await receiptFormData(branch.id);
  return (
    <ReceiptForm editable showCost={can(user, 'cost.view')} {...d}
      header={{ supplierId: '', warehouseId: d.warehouses[0]?.id ?? '', docDate: fmtDate(new Date()), invoiceNo: '', invoiceDate: '', vatRate: '5', note: '' }}
      lines={[]} />
  );
}
