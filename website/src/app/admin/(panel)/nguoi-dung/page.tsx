import type { Role } from '@prisma/client';
import { hashPassword, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { bool, guarded, str } from '@/lib/admin';
import { audit } from '@/lib/audit';
import { DomainError } from '@/lib/errors';
import { ROLE_LABEL, ROLE_PERMISSIONS } from '@/lib/permissions';
import { Flash } from '@/components/admin/Flash';

export const metadata = { title: 'Người dùng' };
const ROLES = Object.keys(ROLE_LABEL) as Role[];

async function saveUser(fd: FormData) {
  'use server';
  await guarded('/admin/nguoi-dung/', async () => {
    const u = await requirePermission('users.manage');
    const id = str(fd, 'id');
    const role = str(fd, 'role') as Role;
    if (!ROLES.includes(role)) throw new DomainError('VALIDATION', 'Vai trò không hợp lệ');
    const pw = str(fd, 'password');
    if (pw && (pw.length < 10 || !/\d/.test(pw) || !/[A-Za-z]/.test(pw))) throw new DomainError('VALIDATION', 'Mật khẩu tối thiểu 10 ký tự, gồm chữ và số');
    if (id) {
      if (id === u.id && (role !== 'ADMIN' || !bool(fd, 'isActive'))) throw new DomainError('VALIDATION', 'Không thể tự hạ quyền hoặc khóa chính mình');
      await prisma.user.update({ where: { id }, data: { fullName: str(fd, 'fullName'), role, isActive: bool(fd, 'isActive'), ...(pw ? { passwordHash: await hashPassword(pw) } : {}) } });
      await audit(u.id, 'USER_UPDATE', 'User', id, { role, isActive: bool(fd, 'isActive'), passwordChanged: !!pw });
      return { msg: 'Đã cập nhật' };
    }
    if (!pw) throw new DomainError('VALIDATION', 'Cần mật khẩu cho tài khoản mới');
    const nu = await prisma.user.create({ data: { email: str(fd, 'email').toLowerCase(), fullName: str(fd, 'fullName'), role, passwordHash: await hashPassword(pw) } });
    await audit(u.id, 'USER_CREATE', 'User', nu.id, { role });
    return { msg: 'Đã tạo tài khoản' };
  });
}

export default async function Users({ searchParams }: { searchParams: Record<string, string> }) {
  await requirePermission('users.manage');
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  return (
    <>
      <h1>Người dùng & phân quyền</h1>
      <p className="sub">Quyền được kiểm tra phía máy chủ. Quyền xem dữ liệu khách hàng (CRM) tách khỏi quyền biên tập nội dung.</p>
      <Flash sp={searchParams} />
      <div className="panel tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Email</th><th>Họ tên</th><th>Vai trò</th><th>Hoạt động</th><th>Mật khẩu mới</th><th></th></tr></thead>
          <tbody>
            {users.map((x) => (
              <tr key={x.id}>
                <td colSpan={6} style={{ padding: 0 }}>
                  <form action={saveUser} className="row" style={{ padding: '8px 10px' }}>
                    <input type="hidden" name="id" value={x.id} />
                    <span style={{ width: 220 }}>{x.email}</span>
                    <input type="text" name="fullName" defaultValue={x.fullName} style={{ width: 200 }} aria-label="Họ tên" />
                    <select name="role" defaultValue={x.role} style={{ width: 200 }} aria-label="Vai trò">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                    <label className="small"><input type="checkbox" name="isActive" defaultChecked={x.isActive} /> Hoạt động</label>
                    <input type="password" name="password" placeholder="(giữ nguyên)" style={{ width: 160 }} autoComplete="new-password" aria-label="Mật khẩu mới" />
                    <button className="b sm primary">Lưu</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form action={saveUser} className="panel row">
        <strong>Thêm:</strong>
        <input type="email" name="email" placeholder="Email" required style={{ width: 220 }} aria-label="Email" />
        <input type="text" name="fullName" placeholder="Họ tên" required style={{ width: 200 }} aria-label="Họ tên" />
        <select name="role" style={{ width: 200 }} aria-label="Vai trò">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
        <input type="hidden" name="isActive" value="on" />
        <input type="password" name="password" placeholder="Mật khẩu (≥10, chữ+số)" required style={{ width: 200 }} autoComplete="new-password" aria-label="Mật khẩu" />
        <button className="b primary">Tạo</button>
      </form>
      <div className="panel">
        <h2>Ma trận quyền</h2>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Quyền</th>{ROLES.map((r) => <th key={r}>{ROLE_LABEL[r]}</th>)}</tr></thead>
          <tbody>{[...new Set(Object.values(ROLE_PERMISSIONS).flat())].map((p) => (
            <tr key={p}><td>{p}</td>{ROLES.map((r) => <td key={r}>{ROLE_PERMISSIONS[r].includes(p) ? '✓' : ''}</td>)}</tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}
