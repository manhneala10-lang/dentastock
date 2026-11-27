import { requirePermission } from '@/lib/auth';
import { SERVICE_OPTIONS } from '@/lib/leads';
import { Flash } from '@/components/admin/Flash';
import { createAction } from '../actions';

export const metadata = { title: 'Thêm khách hàng' };
export default async function NewLead({ searchParams }: { searchParams: Record<string, string> }) {
  await requirePermission('crm.edit');
  return (
    <>
      <h1>Thêm khách hàng</h1>
      <p className="sub">Ghi nhận khách gọi điện, nhắn Zalo/Facebook hoặc đến trực tiếp.</p>
      <Flash sp={searchParams} />
      <form action={createAction} className="panel" style={{ maxWidth: 640 }}>
        <div className="grid2">
          <div className="f"><label htmlFor="n">Họ tên</label><input id="n" name="fullName" type="text" required /></div>
          <div className="f"><label htmlFor="p">Điện thoại</label><input id="p" name="phone" type="text" required /></div>
          <div className="f"><label htmlFor="s">Dịch vụ</label><select id="s" name="serviceInterest"><option value="">—</option>{SERVICE_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="f"><label htmlFor="src">Nguồn</label><select id="src" name="source">{['phone', 'zalo', 'facebook', 'walk-in', 'referral', 'other'].map((s) => <option key={s}>{s}</option>)}</select></div>
        </div>
        <div className="f"><label htmlFor="m">Ghi chú</label><textarea id="m" name="message" /></div>
        <button className="b primary" type="submit">Tạo</button>
      </form>
    </>
  );
}
