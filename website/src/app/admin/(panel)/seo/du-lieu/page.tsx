import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { env } from '@/lib/env';
import { fmtDate, fmtDateTime } from '@/lib/time';
import { ga4Connected, gscConnected } from '@/lib/seo/google';
import { aiConnected } from '@/lib/seo/ai';
import { Flash } from '@/components/admin/Flash';
import { csvImportAction, demoAction } from '../actions';

export const metadata = { title: 'Dữ liệu & kết nối' };
export default async function DataPage({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requirePermission('seo.view');
  const manage = can(u, 'seo.manage');
  const [imports, realCount, demoCount] = await Promise.all([
    prisma.dataImport.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.searchMetric.count({ where: { isDemo: false } }),
    prisma.searchMetric.count({ where: { isDemo: true } }),
  ]);
  const rows: [string, boolean, string][] = [
    ['Google Search Console API', gscConnected(), 'Cần GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 + GSC_SITE_URL, và thêm email service account vào Search Console (quyền Đọc).'],
    ['Google Analytics 4 Data API', ga4Connected(), 'Cần GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 + GA4_PROPERTY_ID, cấp quyền Viewer cho service account.'],
    ['GA4 gắn thẻ trên website', !!env.ga4MeasurementId, 'GA4_MEASUREMENT_ID. Sự kiện generate_lead/cta_click không chứa tên, SĐT.'],
    ['Claude API (bản nháp AI)', aiConnected(), `ANTHROPIC_API_KEY · model ${env.aiModel}. Chỉ gửi brief tổng hợp, không gửi dữ liệu khách hàng.`],
  ];
  return (
    <>
      <h1>Dữ liệu & kết nối</h1>
      <Flash sp={searchParams} />
      <div className="panel">
        <table className="tbl"><tbody>{rows.map(([n, on, h]) => <tr key={n}><td><strong>{n}</strong></td><td><span className={`pill ${on ? 'green' : 'amber'}`}>{on ? 'Đã kết nối' : 'Chưa kết nối'}</span></td><td className="small">{h}</td></tr>)}</tbody></table>
        <p className="small muted" style={{ marginTop: 10 }}>Dữ liệu thật: {realCount} dòng · Dữ liệu demo: {demoCount} dòng (luôn gắn nhãn DEMO, không tính vào báo cáo thật).</p>
      </div>
      {manage && (
        <section className="panel">
          <h2>Nhập CSV Search Console</h2>
          <p className="small">Search Console → Hiệu suất → chọn khoảng ngày → Xuất → CSV. Tải lên tệp <em>Queries.csv</em> (Truy vấn hàng đầu) và/hoặc <em>Pages.csv</em> (Trang hàng đầu), ghi đúng khoảng ngày đã chọn. Nhập lại cùng kỳ sẽ thay thế lần trước. Để so sánh với kỳ trước, nhập thêm CSV của kỳ trước. CSV từ Looker Studio/BigQuery có cột date, query, page cũng được.</p>
          <form action={csvImportAction} className="row">
            <input type="file" name="file" accept=".csv,text/csv" required aria-label="Tệp CSV" />
            <label className="small">Từ <input type="date" name="periodStart" required style={{ width: 150 }} /></label>
            <label className="small">Đến <input type="date" name="periodEnd" required style={{ width: 150 }} /></label>
            <button className="b primary">Nhập</button>
          </form>
        </section>
      )}
      <section className="panel">
        <h2>Lịch sử nhập</h2>
        <table className="tbl"><tbody>{imports.map((i) => <tr key={i.id}><td>{i.filename}</td><td>{fmtDate(i.periodStart)} → {fmtDate(i.periodEnd)}</td><td>{i.rows} dòng</td><td className="small">{fmtDateTime(i.createdAt)}</td></tr>)}{!imports.length && <tr><td className="muted">Chưa nhập.</td></tr>}</tbody></table>
      </section>
      {manage && env.siteEnv !== 'production' && (
        <section className="panel">
          <h2>Dữ liệu demo (chỉ môi trường thử)</h2>
          <form action={demoAction} className="row"><button className="b" name="op" value="make">Tạo dữ liệu demo</button><button className="b danger" name="op" value="clear">Xóa dữ liệu demo</button></form>
        </section>
      )}
    </>
  );
}
