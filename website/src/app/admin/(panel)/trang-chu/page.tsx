import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSettingUncached } from '@/lib/settings';
import { fmtDateTime } from '@/lib/time';
import { Flash } from '@/components/admin/Flash';
import { DevicePreview, JsonEditor } from '@/components/admin/JsonEditor';
import { settingAction } from './actions';

export const metadata = { title: 'Trang chủ' };
export default async function HomepageAdmin({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requirePermission('homepage.edit');
  const [draft, published, row, revs] = await Promise.all([
    getSettingUncached('homepage', 'draft'),
    getSettingUncached('homepage', 'published'),
    prisma.setting.findUnique({ where: { key: 'homepage' } }),
    prisma.settingRevision.findMany({ where: { key: 'homepage' }, orderBy: { version: 'desc' }, take: 20 }),
  ]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(published);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Trang chủ</h1>
          <p className="sub">Sửa văn bản, ảnh, nút, đường dẫn, thứ tự và trạng thái hiển thị các khối. Xuất bản lần cuối: {fmtDateTime(row?.publishedAt)}.</p>
        </div>
        {dirty && <span className="pill amber">Bản nháp có thay đổi chưa xuất bản</span>}
      </div>
      <Flash sp={searchParams} />
      <div className="editor-layout" style={{ gridTemplateColumns: 'minmax(0,460px) minmax(0,1fr)' }}>
        <form action={settingAction}>
          <input type="hidden" name="key" value="homepage" />
          <JsonEditor initial={draft as never} />
          <div className="row" style={{ position: 'sticky', bottom: 0, background: '#f4f6f4', padding: '10px 0' }}>
            <button className="b" name="op" value="save">Lưu nháp & xem trước</button>
            {can(u, 'homepage.publish') && <button className="b primary" name="op" value="save-publish">Lưu & xuất bản</button>}
          </div>
        </form>
        <div>
          <DevicePreview src="/preview/homepage/" />
          {can(u, 'homepage.publish') && (
            <div className="panel" style={{ marginTop: 18 }}>
              <h2>Xuất bản & phiên bản</h2>
              <form action={settingAction} className="row" style={{ marginBottom: 12 }}>
                <input type="hidden" name="key" value="homepage" />
                <input type="text" name="note" placeholder="Ghi chú phiên bản" aria-label="Ghi chú" style={{ maxWidth: 280 }} />
                <button className="b primary" name="op" value="publish" disabled={!dirty}>Xuất bản bản nháp</button>
                <button className="b" name="op" value="reset">Đặt lại mặc định thiết kế</button>
              </form>
              <table className="tbl">
                <thead><tr><th>Phiên bản</th><th>Ghi chú</th><th>Thời gian</th><th></th></tr></thead>
                <tbody>
                  {revs.map((r) => (
                    <tr key={r.id}>
                      <td>v{r.version}</td><td>{r.note ?? '—'}</td><td className="small">{fmtDateTime(r.createdAt)}</td>
                      <td className="row">
                        <a className="b sm" href={`/preview/homepage/?version=${r.version}`} target="_blank" rel="noopener">Xem</a>
                        <form action={settingAction}><input type="hidden" name="key" value="homepage" /><input type="hidden" name="version" value={r.version} /><button className="b sm" name="op" value="restore">Khôi phục</button></form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
