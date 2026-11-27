import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { fmtDateTime } from '@/lib/time';

export const metadata = { title: 'Nhật ký thao tác' };
export default async function AuditPage({ searchParams }: { searchParams: { action?: string; entity?: string } }) {
  await requirePermission('audit.view');
  const rows = await prisma.auditLog.findMany({
    where: { ...(searchParams.action ? { action: searchParams.action } : {}), ...(searchParams.entity ? { entityType: searchParams.entity } : {}) },
    orderBy: { createdAt: 'desc' }, take: 300, include: { user: { select: { fullName: true, email: true } } },
  });
  const actions = await prisma.auditLog.findMany({ distinct: ['action'], select: { action: true } });
  return (
    <>
      <h1>Nhật ký thao tác</h1>
      <p className="sub">Đăng nhập, xuất bản, thay đổi trạng thái khách hàng, xuất CSV, phân quyền… (300 bản ghi gần nhất)</p>
      <form className="filters" method="get">
        <select name="action" defaultValue={searchParams.action ?? ''} aria-label="Hành động"><option value="">Mọi hành động</option>{actions.map((a) => <option key={a.action}>{a.action}</option>)}</select>
        <button className="b">Lọc</button>
      </form>
      <div className="panel tbl-wrap" style={{ padding: 0 }}>
        <table className="tbl">
          <thead><tr><th>Thời gian</th><th>Người dùng</th><th>Hành động</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td className="small">{fmtDateTime(r.createdAt)}</td><td>{r.user?.fullName ?? 'Hệ thống'}</td><td><code>{r.action}</code></td><td className="small">{r.entityType} {r.entityId?.slice(0, 10)}</td><td className="small" style={{ maxWidth: 380, wordBreak: 'break-all' }}>{r.detail ? JSON.stringify(r.detail).slice(0, 200) : ''}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
