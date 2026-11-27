import Link from 'next/link';
import { requireUser, can } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { prisma } from '@/server/db';
import { fmtDate, fmtVnd } from '@/lib/format';
import { DecideForm } from './DecideForm';

export default async function ApprovalsPage({ searchParams }: { searchParams: { done?: string } }) {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  const allowed = can(user, 'approval.decide');
  const docs = allowed ? await prisma.stockDocument.findMany({ where: { branchId: branch.id, status: 'PENDING_APPROVAL' }, orderBy: { createdAt: 'asc' } }) : [];
  const users = new Map((await prisma.user.findMany()).map((u) => [u.id, u.fullName]));
  return (
    <div className="content">
      <div className="page-head"><div><h1>Chờ duyệt</h1><p className="sub">Người tạo chứng từ không được tự duyệt</p></div></div>
      {searchParams.done && <div className="alert grn" role="status">{searchParams.done}</div>}
      {!allowed && <div className="alert amb">Vai trò của bạn không có quyền duyệt chứng từ.</div>}
      <section className="card scroll-x">
        <table className="tbl">
          <thead><tr><th>Chứng từ</th><th>Ngày</th><th>Người tạo</th><th className="num">Giá trị</th><th>Lý do cần duyệt</th><th>Quyết định</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td className="strong nowrap"><Link href={`/stock-in/${d.id}`}>{d.docNo}</Link></td>
                <td>{fmtDate(d.docDate)}</td>
                <td className="nowrap">{users.get(d.createdById)}</td>
                <td className="num">{fmtVnd(d.totalAmount)}</td>
                <td style={{ minWidth: 220 }}>{d.approvalReason}</td>
                <td>{d.createdById === user.id ? <span className="badge b-gry">Bạn là người tạo</span> : <DecideForm id={d.id} />}</td>
              </tr>
            ))}
            {allowed && !docs.length && <tr><td colSpan={6} className="muted">Không có chứng từ chờ duyệt.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
