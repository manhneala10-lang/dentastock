import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Flash } from '@/components/admin/Flash';
import { buildMap, resolveRedirect } from '@/lib/seo/redirects';
import { redirectAction } from '../actions';

export const metadata = { title: 'Chuyển hướng' };
export default async function Redirects({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requirePermission('seo.view');
  const manage = can(u, 'seo.manage');
  const rows = await prisma.redirect.findMany({ orderBy: { fromPath: 'asc' } });
  const map = buildMap(rows.map((r) => ({ from: r.fromPath, to: r.toPath, status: r.statusCode, prefix: r.match === 'PREFIX' })));
  const test = searchParams.test ? resolveRedirect(map, searchParams.test) : undefined;
  const loops = rows.filter((r) => r.toPath && rows.some((x) => x.fromPath === r.toPath && x.toPath === r.fromPath));
  return (
    <>
      <h1>Chuyển hướng URL</h1>
      <p className="sub">301 cho URL đổi địa chỉ, 410 cho nội dung gỡ bỏ. Bảng URL cũ → mới đầy đủ: <code>docs/migration/url-map.csv</code>. {rows.length} quy tắc.</p>
      <Flash sp={searchParams} />
      {loops.length > 0 && <div className="flash err">Phát hiện vòng lặp chuyển hướng: {loops.map((l) => l.fromPath).join(', ')}</div>}
      <form className="filters" method="get">
        <input type="text" name="test" placeholder="Thử một URL cũ, vd /nang-xoang/" defaultValue={searchParams.test} style={{ width: 320 }} aria-label="URL thử" />
        <button className="b">Kiểm tra</button>
        {searchParams.test && <span className="small">{test ? (test.status === 410 ? '→ 410 Gone' : `→ ${test.status} ${test.to}`) : '→ không có chuyển hướng (trang nội dung hoặc 404)'}</span>}
      </form>
      {manage && (
        <form action={redirectAction} className="panel row">
          <strong>Thêm:</strong>
          <input type="text" name="fromPath" placeholder="/url-cu/" required style={{ width: 240 }} aria-label="URL cũ" />
          <input type="text" name="toPath" placeholder="/url-moi/ (để trống nếu 410)" style={{ width: 240 }} aria-label="URL mới" />
          <select name="statusCode" style={{ width: 100 }} aria-label="Mã"><option>301</option><option>302</option><option>410</option></select>
          <select name="match" style={{ width: 130 }} aria-label="Kiểu"><option value="EXACT">Chính xác</option><option value="PREFIX">Tiền tố</option></select>
          <input type="text" name="note" placeholder="Ghi chú" style={{ width: 200 }} aria-label="Ghi chú" />
          <button className="b primary">Lưu</button>
        </form>
      )}
      <div className="panel tbl-wrap" style={{ padding: 0 }}>
        <table className="tbl">
          <thead><tr><th>URL cũ</th><th>Đích</th><th>Mã</th><th>Kiểu</th><th>Ghi chú</th><th></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><code>{r.fromPath}</code></td><td>{r.toPath ?? '—'}</td><td>{r.statusCode}</td><td>{r.match === 'PREFIX' ? 'Tiền tố' : 'Chính xác'}</td><td className="small">{r.note}</td>
              <td>{manage && <form action={redirectAction}><input type="hidden" name="id" value={r.id} /><button className="b sm danger" name="op" value="delete">Xóa</button></form>}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
