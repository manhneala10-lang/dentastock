import Link from 'next/link';

const INFO: Record<string, [string, string]> = {
  stocktake: ['Kiểm kê', 'FR-D04 · Sprint 5'],
  reports: ['Báo cáo', 'FR-G01…G06 · Sprint 5 và 8'],
  catalog: ['Danh mục', 'FR-A01…A07 · Sprint 1 (giao diện quản trị danh mục)'],
};

export default function ComingSoon({ searchParams }: { searchParams: { f?: string } }) {
  const [name, ref] = INFO[searchParams.f ?? ''] ?? ['Chức năng', ''];
  return (
    <div className="content">
      <h1>{name}</h1>
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={{ margin: 0 }}>Màn hình này chưa được xây trong bản hiện tại. Theo lộ trình SRS: <b>{ref}</b>.</p>
        <Link href="/" className="btn" style={{ alignSelf: 'flex-start' }}>Về trang chủ</Link>
      </div>
    </div>
  );
}
