'use server';
import { requirePermission } from '@/lib/auth';
import { guarded, str } from '@/lib/admin';
import { publishSetting, resetDraftToDefault, restoreSetting, saveDraft } from '@/lib/settings';
import { DomainError } from '@/lib/errors';

const KEYS = { homepage: { edit: 'homepage.edit', publish: 'homepage.publish', back: '/admin/trang-chu/' }, site: { edit: 'settings.manage', publish: 'settings.manage', back: '/admin/cai-dat/' } } as const;
type K = keyof typeof KEYS;
const key = (fd: FormData): K => (str(fd, 'key') === 'site' ? 'site' : 'homepage');

export async function settingAction(fd: FormData) {
  const k = key(fd);
  const cfg = KEYS[k];
  const op = str(fd, 'op');
  await guarded(cfg.back, async () => {
    if (op === 'save' || op === 'save-publish') {
      const u = await requirePermission(cfg.edit);
      let value: unknown;
      try {
        value = JSON.parse(String(fd.get('json') ?? ''));
      } catch {
        throw new DomainError('VALIDATION', 'Dữ liệu không đọc được');
      }
      await saveDraft(k, value, u.id);
      if (op === 'save-publish') {
        const pu = await requirePermission(cfg.publish);
        const v = await publishSetting(k, pu.id, str(fd, 'note') || undefined);
        return { msg: `Đã lưu và xuất bản phiên bản ${v}` };
      }
      return { msg: 'Đã lưu bản nháp — xem trước bên dưới' };
    }
    if (op === 'publish') {
      const u = await requirePermission(cfg.publish);
      const v = await publishSetting(k, u.id, str(fd, 'note') || undefined);
      return { msg: `Đã xuất bản phiên bản ${v}` };
    }
    if (op === 'restore') {
      const u = await requirePermission(cfg.publish);
      const v = await restoreSetting(k, Number(str(fd, 'version')), u.id);
      return { msg: `Đã khôi phục và xuất bản thành phiên bản ${v}` };
    }
    if (op === 'reset') {
      const u = await requirePermission(cfg.edit);
      await resetDraftToDefault(k, u.id);
      return { msg: 'Bản nháp đã về mặc định theo thiết kế 3D (chưa xuất bản)' };
    }
  });
}
