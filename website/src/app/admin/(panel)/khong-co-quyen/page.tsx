import Link from 'next/link';

export const metadata = { title: 'Không có quyền' };
export default function Denied({ searchParams }: { searchParams: { q?: string } }) {
  return (
    <div className="panel" style={{ maxWidth: 560 }}>
      <h1>Không có quyền truy cập</h1>
      <p className="sub">Tài khoản của bạn không có quyền <code>{searchParams.q}</code>. Thao tác đã được ghi nhật ký. Liên hệ quản trị viên nếu cần cấp quyền.</p>
      <Link className="b" href="/admin/">Về tổng quan</Link>
    </div>
  );
}
