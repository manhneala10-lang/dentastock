import type { Role } from '@prisma/client';

/** Quyền nguyên tử. Kiểm tra ở phía máy chủ trong mọi server action / route handler. */
export const PERMISSIONS = [
  'dashboard.view',
  'content.view',
  'content.edit', // tạo, sửa bản nháp, gửi duyệt
  'content.publish', // duyệt, xuất bản, hẹn giờ, lưu trữ
  'content.medical_review', // xác nhận duyệt chuyên môn y khoa
  'media.manage',
  'homepage.edit',
  'homepage.publish',
  'settings.manage', // logo, menu, footer, hotline, màu thương hiệu
  'pricing.manage',
  'crm.view', // xem thông tin khách hàng
  'crm.edit',
  'crm.export',
  'crm.assign',
  'crm.report', // số liệu tổng hợp, không có dữ liệu cá nhân
  'seo.view',
  'seo.manage', // từ khóa, chuyển hướng, metadata, nhập CSV, lịch chạy
  'users.manage',
  'audit.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Quản trị',
  EDITOR: 'Biên tập',
  SEO: 'SEO',
  RECEPTION: 'Lễ tân',
  DOCTOR: 'Bác sĩ duyệt chuyên môn',
};

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: PERMISSIONS,
  // Biên tập: nội dung & media, KHÔNG xem dữ liệu khách hàng, KHÔNG tự xuất bản
  EDITOR: ['dashboard.view', 'content.view', 'content.edit', 'media.manage', 'homepage.edit', 'seo.view'],
  // SEO: metadata, từ khóa, chuyển hướng, báo cáo chuyển đổi tổng hợp; KHÔNG xem dữ liệu khách hàng
  SEO: ['dashboard.view', 'content.view', 'content.edit', 'media.manage', 'seo.view', 'seo.manage', 'crm.report'],
  // Lễ tân: CRM, không sửa nội dung, không xuất CSV
  RECEPTION: ['dashboard.view', 'crm.view', 'crm.edit', 'crm.assign', 'crm.report'],
  // Bác sĩ: duyệt chuyên môn nội dung y khoa
  DOCTOR: ['dashboard.view', 'content.view', 'content.medical_review', 'seo.view'],
};

export const roleCan = (role: Role, p: Permission) => ROLE_PERMISSIONS[role].includes(p);
