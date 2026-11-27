import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSettingUncached } from '@/lib/settings';
import { fmtDateTime } from '@/lib/time';
import { Flash } from '@/components/admin/Flash';
import { DevicePreview, JsonEditor } from '@/components/admin/JsonEditor';
import { settingAction } from '../trang-chu/actions';

export const metadata = { title: 'Cài đặt chung' };
export default async function SiteSettingsAdmin({ searchParams }: { searchParams: Record<string, string> }) {
  await requirePermission('settings.manage');
  const [draft, revs] = await Promise.all([getSettingUncached('site', 'draft'), prisma.settingRevision.findMany({ where: { key: 'site' }, orderBy: { version: 'desc' }, take: 15 })]);
  return (
    <>
      <h1>Cài đặt chung</h1>
      <p className="sub">Logo, menu, footer, giờ mở cửa, hotline, địa chỉ, mạng xã hội và màu thương hiệu. Thông tin pháp lý/hotline cần đúng hồ sơ đã duyệt.</p>
      <Flash sp={searchParams} />
      <div className="editor-layout" style={{ gridTemplateColumns: 'minmax(0,460px) minmax(0,1fr)' }}>
        <form action={settingAction}>
          <input type="hidden" name="key" value="site" />
          <JsonEditor initial={draft as never} />
          <div className="row" style={{ position: 'sticky', bottom: 0, background: '#f4f6f4', padding: '10px 0' }}>
            <button className="b" name="op" value="save">Lưu nháp & xem trước</button>
            <button className="b primary" name="op" value="save-publish">Lưu & xuất bản</button>
          </div>
        </form>
        <div>
          <DevicePreview src="/preview/homepage/" />
          <div className="panel" style={{ marginTop: 18 }}>
            <h2>Phiên bản</h2>
            <table className="tbl"><tbody>
              {revs.map((r) => (
                <tr key={r.id}><td>v{r.version}</td><td>{r.note ?? '—'}</td><td className="small">{fmtDateTime(r.createdAt)}</td>
                  <td><form action={settingAction}><input type="hidden" name="key" value="site" /><input type="hidden" name="version" value={r.version} /><button className="b sm" name="op" value="restore">Khôi phục</button></form></td></tr>
              ))}
            </tbody></table>
          </div>
        </div>
      </div>
    </>
  );
}
