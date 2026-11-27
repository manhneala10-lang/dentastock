import '../admin.css';
import { redirect } from 'next/navigation';
import { can, endSession, requireUser } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/permissions';
import { AdminNav, type NavItem } from '@/components/admin/Nav';
import { env } from '@/lib/env';

export const metadata = { title: { default: 'Quản trị', template: '%s · Quản trị Đức Hậu' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function logout() {
  'use server';
  endSession();
  redirect('/admin/login/');
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const items: (NavItem & { show: boolean })[] = [
    { href: '/admin/', label: 'Tổng quan', show: true },
    { href: '/admin/khach-hang/', label: 'Khách hàng (CRM)', group: 'Phòng khám', show: can(u, 'crm.view') },
    { href: '/admin/bao-cao/', label: 'Báo cáo chuyển đổi', group: 'Phòng khám', show: can(u, 'crm.report') },
    { href: '/admin/noi-dung/', label: 'Nội dung', group: 'Website', show: can(u, 'content.view') },
    { href: '/admin/trang-chu/', label: 'Trang chủ', group: 'Website', show: can(u, 'homepage.edit') },
    { href: '/admin/media/', label: 'Thư viện ảnh', group: 'Website', show: can(u, 'media.manage') },
    { href: '/admin/bang-gia/', label: 'Bảng giá', group: 'Website', show: can(u, 'pricing.manage') },
    { href: '/admin/cai-dat/', label: 'Cài đặt chung', group: 'Website', show: can(u, 'settings.manage') },
    { href: '/admin/seo/', label: 'SEO hằng ngày', group: 'SEO', show: can(u, 'seo.view') },
    { href: '/admin/seo/lich/', label: 'Lịch biên tập', group: 'SEO', show: can(u, 'seo.view') },
    { href: '/admin/seo/tu-khoa/', label: 'Từ khóa', group: 'SEO', show: can(u, 'seo.view') },
    { href: '/admin/seo/chuyen-huong/', label: 'Chuyển hướng', group: 'SEO', show: can(u, 'seo.view') },
    { href: '/admin/seo/du-lieu/', label: 'Dữ liệu & kết nối', group: 'SEO', show: can(u, 'seo.view') },
    { href: '/admin/nguoi-dung/', label: 'Người dùng', group: 'Hệ thống', show: can(u, 'users.manage') },
    { href: '/admin/nhat-ky/', label: 'Nhật ký thao tác', group: 'Hệ thống', show: can(u, 'audit.view') },
  ];
  return (
    <div className="adm">
      <aside className="adm-side">
        <a className="brand" href="/" target="_blank" rel="noopener">
          Nha khoa Đức Hậu
          <small>Quản trị website · {env.siteEnv === 'production' ? 'Production' : env.siteEnv === 'staging' ? 'Staging' : 'Local'}</small>
        </a>
        <AdminNav items={items.filter((i) => i.show)} />
        <div className="me">
          <strong>{u.fullName}</strong>
          {ROLE_LABEL[u.role]}
          <form action={logout} style={{ marginTop: 8 }}>
            <button className="b sm" type="submit">Đăng xuất</button>
          </form>
        </div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}
