import Link from 'next/link';
import { requireUser, assertPermission, can } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { prisma } from '@/server/db';
import { fmtDate, fmtVnd } from '@/lib/format';

const STATUS: Record<string, [string, string]> = { DRAFT: ['Nháp', 'b-gry'], PENDING_APPROVAL: ['Chờ duyệt', 'b-amb'], POSTED: ['Đã ghi sổ', 'b-grn'], REJECTED: ['Bị từ chối', 'b-red'], CANCELLED: ['Đã hủy', 'b-gry'], APPROVED: ['Đã duyệt', 'b-blu'] };

export default async function StockInList() {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  assertPermission(user, 'stock.view', branch.id);
  const docs = await prisma.stockDocument.findMany({ where: { branchId: branch.id, type: 'RECEIPT' }, orderBy: { createdAt: 'desc' }, take: 100 });
  const sups = new Map((await prisma.supplier.findMany()).map((s) => [s.id, s.name]));
  return (
    <div className="content">
      <div className="page-head">
        <div><h1>Nhập kho</h1><p className="sub">Phiếu nhập từ nhà cung cấp</p></div>
        {can(user, 'stock_in.create') && <Link className="btn pri" href="/stock-in/new">+ Tạo phiếu nhập</Link>}
      </div>
      <section className="card scroll-x">
        <table className="tbl">
          <thead><tr><th>Số phiếu</th><th>Ngày</th><th>Nhà cung cấp</th><th>Số HĐ</th>{can(user, 'cost.view') && <th className="num">Tiền hàng</th>}<th>Trạng thái</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td className="strong nowrap"><Link href={`/stock-in/${d.id}`}>{d.docNo}</Link></td>
                <td>{fmtDate(d.docDate)}</td>
                <td>{sups.get(d.supplierId ?? '') ?? '—'}</td>
                <td>{d.invoiceNo ?? '—'}</td>
                {can(user, 'cost.view') && <td className="num">{fmtVnd(d.totalAmount)}</td>}
                <td><span className={`badge ${STATUS[d.status]?.[1]}`}>{STATUS[d.status]?.[0] ?? d.status}</span></td>
              </tr>
            ))}
            {!docs.length && <tr><td colSpan={6} className="muted">Chưa có phiếu nhập.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
