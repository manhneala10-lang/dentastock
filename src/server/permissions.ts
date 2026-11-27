/** Quyền nguyên tử dạng `module.action` (FR-H01) và vai trò mặc định (SRS 2.1–2.2). */
export const PERMISSIONS = [
  'catalog.view', 'catalog.edit',
  'stock.view', 'stock_in.create', 'stock_in.approve',
  'issue_case.create', 'issue.approve',
  'lab_order.view', 'lab_order.create', 'lab_order.update_status', 'lab_order.qc',
  'cost.view', 'approval.decide', 'audit.view', 'admin.manage', 'period.lock',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const DEFAULT_ROLES: Record<string, { name: string; permissions: Permission[] }> = {
  ADM: { name: 'Quản trị hệ thống', permissions: [...PERMISSIONS] },
  OWN: { name: 'Chủ doanh nghiệp', permissions: ['catalog.view', 'stock.view', 'stock_in.approve', 'issue.approve', 'lab_order.view', 'cost.view', 'approval.decide', 'audit.view', 'period.lock'] },
  BM: { name: 'Quản lý chi nhánh', permissions: ['catalog.view', 'stock.view', 'stock_in.approve', 'issue.approve', 'lab_order.view', 'lab_order.qc', 'cost.view', 'approval.decide', 'audit.view'] },
  WH: { name: 'Thủ kho', permissions: ['catalog.view', 'catalog.edit', 'stock.view', 'stock_in.create', 'issue_case.create', 'lab_order.view', 'lab_order.create', 'lab_order.update_status', 'cost.view'] },
  DR: { name: 'Bác sĩ', permissions: ['catalog.view', 'issue_case.create', 'lab_order.view', 'lab_order.create', 'lab_order.update_status', 'lab_order.qc'] },
  AS: { name: 'Trợ thủ', permissions: ['catalog.view', 'issue_case.create', 'lab_order.view'] },
  ACC: { name: 'Kế toán', permissions: ['catalog.view', 'stock.view', 'lab_order.view', 'cost.view', 'period.lock'] },
  REC: { name: 'Lễ tân', permissions: ['lab_order.view'] },
};
