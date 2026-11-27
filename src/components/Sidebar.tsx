'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { I } from './Icons';

const NAV = [
  { href: '/', label: 'Trang chủ', icon: I.home, exact: true },
  { href: '/stock', label: 'Tồn kho', icon: I.box },
  { href: '/stock-in', label: 'Nhập kho', icon: I.inbound },
  { href: '/cases', label: 'Xuất theo ca', icon: I.clipboard },
  { href: '/coming-soon?f=stocktake', label: 'Kiểm kê', icon: I.list },
  { href: '/lab-orders', label: 'Đơn Labo', icon: I.kanban },
  { href: '/coming-soon?f=reports', label: 'Báo cáo', icon: I.chart },
  { href: '/coming-soon?f=catalog', label: 'Danh mục', icon: I.table },
];

export function Sidebar({ pendingCount }: { pendingCount: number }) {
  const path = usePathname();
  const active = (href: string, exact?: boolean) => {
    const base = href.split('?')[0]!;
    return exact ? path === base : base !== '/coming-soon' && (path === base || path.startsWith(`${base}/`));
  };
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo">{I.tooth}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontWeight: 700, fontSize: 16 }}>DentaStock</span>
          <span className="small muted">Kho vật tư &amp; Labo</span>
        </div>
      </div>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className={`nav${active(n.href, n.exact) ? ' on' : ''}`}>
          {n.icon}
          {n.label}
        </Link>
      ))}
      <Link href="/approvals" className={`nav${path.startsWith('/approvals') ? ' on' : ''}`}>
        {I.check}
        <span style={{ flex: 1 }}>Chờ duyệt</span>
        {pendingCount > 0 && <span className="badge b-red">{pendingCount}</span>}
      </Link>
    </aside>
  );
}
