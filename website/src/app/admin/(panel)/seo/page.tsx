import Link from 'next/link';
import type { OpportunityStatus, OpportunityType } from '@prisma/client';
import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSettingUncached } from '@/lib/settings';
import { fmtDate, fmtDateTime } from '@/lib/time';
import { gscConnected, ga4Connected } from '@/lib/seo/google';
import { aiConnected } from '@/lib/seo/ai';
import { Flash } from '@/components/admin/Flash';
import { changeDecisionAction, opportunityAction, runNowAction, scheduleAction } from './actions';

export const metadata = { title: 'SEO hằng ngày' };
const OT: Record<OpportunityType, string> = { LOW_CTR: 'CTR thấp', CONTENT_GAP: 'Thiếu nội dung', DECLINING: 'Giảm hiệu suất', STALE_CONTENT: 'Cần cập nhật', CANNIBALIZATION: 'Trùng ý định' };
const OS: Record<OpportunityStatus, string> = { OPEN: 'Mới', QUEUED: 'Đã đưa vào lịch', DISMISSED: 'Bỏ qua', DONE: 'Xong' };
type M = { clicks?: number; impressions?: number; ctr?: number; avgPosition?: number | null; conversions?: number; window?: { start: string; end: string } };
const fmtM = (m: M | null | undefined) => (m ? `${m.clicks ?? 0} nhấp · ${m.impressions ?? 0} hiển thị · CTR ${m.impressions ? (((m.clicks ?? 0) / m.impressions) * 100).toFixed(1) : '0.0'}% · VTTB ${m.avgPosition ? m.avgPosition.toFixed(1) : '—'}${m.conversions != null ? ` · ${m.conversions} chuyển đổi` : ''}` : 'chưa đến hạn');

function Conn({ on, label }: { on: boolean; label: string }) {
  return <div className="kpi"><div className="v" style={{ fontSize: 15 }}><span className={`pill ${on ? 'green' : 'amber'}`}>{on ? 'Đã kết nối' : 'Chưa kết nối'}</span></div><div className="l">{label}</div></div>;
}

export default async function SeoDashboard({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requirePermission('seo.view');
  const manage = can(u, 'seo.manage');
  const status = (searchParams.status as OpportunityStatus) || 'OPEN';
  const [sch, runs, opps, review, recent, changes, latestReal, latestDemo, imports] = await Promise.all([
    getSettingUncached('seo-schedule', 'published'),
    prisma.jobRun.findMany({ orderBy: { startedAt: 'desc' }, take: 10 }),
    prisma.opportunity.findMany({ where: { status }, orderBy: { score: 'desc' }, take: 40 }),
    prisma.content.findMany({ where: { status: { in: ['IN_REVIEW', 'APPROVED', 'SCHEDULED'] } }, orderBy: { updatedAt: 'desc' }, take: 10 }),
    prisma.content.findMany({ where: { livePath: { not: null }, liveAt: { gte: new Date(Date.now() - 30 * 86400_000) } }, orderBy: { liveAt: 'desc' }, take: 10 }),
    prisma.seoChange.findMany({ orderBy: { appliedAt: 'desc' }, take: 15, include: { checkpoints: { orderBy: { dayOffset: 'asc' } } } }),
    prisma.searchMetric.findFirst({ where: { isDemo: false }, orderBy: { periodEnd: 'desc' } }),
    prisma.searchMetric.findFirst({ where: { isDemo: true }, orderBy: { periodEnd: 'desc' } }),
    prisma.dataImport.count(),
  ]);
  const last = runs[0];
  const st = (last?.stats ?? {}) as { dataMode?: string; window?: { latest: string }; opportunities?: { found: number; created: number }; tasksQueued?: number; sources?: Record<string, { latestDate?: string; lagDays?: number; connected?: boolean; rows?: number }> };
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>SEO hằng ngày</h1>
          <p className="sub">Lịch chạy {sch.time} (Asia/Ho_Chi_Minh){sch.paused ? ' — ĐANG TẠM DỪNG' : ''}. “Vị trí trung bình” (VTTB) là chỉ số của Search Console, không phải thứ hạng cố định.</p>
        </div>
        {manage && <form action={runNowAction}><button className="b primary">Chạy ngay</button></form>}
      </div>
      <Flash sp={searchParams} />
      {st.dataMode === 'demo' && <div className="flash warn">Lần chạy gần nhất dùng <strong>DỮ LIỆU DEMO</strong> — chỉ để thử quy trình, không phải số liệu thật.</div>}
      <div className="grid4" style={{ marginBottom: 18 }}>
        <Conn on={gscConnected()} label={`Search Console · dữ liệu thật mới nhất: ${latestReal ? fmtDate(latestReal.periodEnd) : 'chưa có'}${imports ? ` · ${imports} lần nhập CSV` : ''}`} />
        <Conn on={ga4Connected()} label="Google Analytics 4" />
        <Conn on={aiConnected()} label="API AI tạo bản nháp" />
        <div className="kpi"><div className="v">{last ? <span className={`pill ${last.status === 'SUCCESS' ? 'green' : last.status === 'FAILED' ? 'red' : 'amber'}`}>{last.status}</span> : '—'}</div><div className="l">Lần chạy gần nhất {last ? fmtDateTime(last.startedAt) : ''}{latestDemo ? ' · có dữ liệu demo' : ''}</div></div>
      </div>

      <div className="grid2">
        <section className="panel">
          <h2>Hôm nay đã phân tích gì</h2>
          {last ? (
            <ul className="timeline">
              <li>Bộ dữ liệu: <strong>{st.dataMode === 'real' ? 'Thật' : st.dataMode === 'demo' ? 'DEMO' : 'Không có'}</strong>{st.window ? ` · ngày dữ liệu mới nhất ${st.window.latest}` : ''}</li>
              {st.sources && Object.entries(st.sources).map(([k, v]) => <li key={k}>{k.toUpperCase()}: {v.connected === false ? 'chưa kết nối' : `${v.rows ?? 0} dòng, mới nhất ${v.latestDate ?? '—'}, độ trễ ${v.lagDays ?? '—'} ngày`}</li>)}
              <li>Cơ hội: {st.opportunities ? `${st.opportunities.found} (mới ${st.opportunities.created})` : '—'} · Nhiệm vụ thêm vào lịch: {st.tasksQueued ?? 0}</li>
              {(last.errors as string[]).map((e) => <li key={e} style={{ color: '#9b2c25' }}>Lỗi: {e}</li>)}
              {((last.log as { step: string; msg: string; level: string }[]) ?? []).map((l, i) => <li key={i} className="small muted">[{l.step}] {l.msg}</li>)}
            </ul>
          ) : <p className="muted">Chưa có lần chạy nào.</p>}
        </section>
        <section className="panel">
          <h2>Lịch chạy</h2>
          <form action={scheduleAction}>
            <div className="grid2">
              <div className="f"><label htmlFor="time">Giờ chạy (Asia/Ho_Chi_Minh)</label><input id="time" name="time" type="time" defaultValue={sch.time} disabled={!manage} /></div>
              <div className="f"><label htmlFor="maxAttempts">Số lần thử lại tối đa/ngày</label><input id="maxAttempts" name="maxAttempts" type="number" min={1} max={5} defaultValue={sch.maxAttempts} disabled={!manage} /></div>
            </div>
            <label className="row small"><input type="checkbox" name="paused" defaultChecked={sch.paused} disabled={!manage} /> Tạm dừng</label>
            <label className="row small"><input type="checkbox" name="useDemoData" defaultChecked={sch.useDemoData} disabled={!manage} /> Dùng dữ liệu demo khi chưa có dữ liệu thật</label>
            {manage && <button className="b" style={{ marginTop: 10 }}>Lưu lịch</button>}
          </form>
          <h2 style={{ marginTop: 16 }}>Lịch sử chạy</h2>
          <table className="tbl"><tbody>{runs.map((r) => <tr key={r.id}><td className="small">{fmtDateTime(r.startedAt)}</td><td>{r.trigger} · lần {r.attempt}</td><td><span className={`pill ${r.status === 'SUCCESS' ? 'green' : r.status === 'FAILED' ? 'red' : 'amber'}`}>{r.status}</span></td></tr>)}</tbody></table>
        </section>
      </div>

      <section className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Cơ hội có bằng chứng</h2>
          <div className="tabs" style={{ margin: 0, border: 0 }}>{(Object.keys(OS) as OpportunityStatus[]).map((s) => <Link key={s} href={`/admin/seo/?status=${s}`} aria-current={status === s ? 'page' : undefined}>{OS[s]}</Link>)}</div>
        </div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Loại</th><th>Truy vấn / URL</th><th>Kỳ</th><th>Bằng chứng</th><th>Hành động</th><th>Điểm</th><th></th></tr></thead>
          <tbody>{opps.map((o) => (
            <tr key={o.id}>
              <td><span className="pill blue">{OT[o.type]}</span>{o.isDemo && <span className="pill amber">DEMO</span>}</td>
              <td>{o.query && <div><strong>{o.query}</strong></div>}{o.page && <a href={o.page} target="_blank" rel="noopener" className="small">{o.page}</a>}</td>
              <td className="small">{fmtDate(o.windowStart)} → {fmtDate(o.windowEnd)}</td>
              <td className="small" style={{ maxWidth: 320 }}>{o.reason}</td>
              <td className="small" style={{ maxWidth: 260 }}>{o.action}</td>
              <td>{o.score.toFixed(1)}</td>
              <td>{manage && o.status === 'OPEN' && <form action={opportunityAction}><input type="hidden" name="id" value={o.id} /><button className="b sm" name="status" value="DISMISSED">Bỏ qua</button></form>}</td>
            </tr>
          ))}{!opps.length && <tr><td colSpan={7} className="muted">Không có cơ hội ở trạng thái này. Cần dữ liệu Search Console (kết nối API hoặc nhập CSV).</td></tr>}</tbody>
        </table></div>
      </section>

      <div className="grid2">
        <section className="panel">
          <h2>Bài đang chờ duyệt / hẹn giờ</h2>
          <ul className="timeline">{review.map((c) => <li key={c.id}><Link href={`/admin/noi-dung/${c.id}/`}>{c.title}</Link> <span className="pill">{c.status}</span>{c.publishAt && <span className="small muted"> · {fmtDateTime(c.publishAt)}</span>}{c.aiGenerated && <span className="pill amber">AI</span>}</li>)}{!review.length && <li className="muted">Không có.</li>}</ul>
        </section>
        <section className="panel">
          <h2>Đã đăng 30 ngày qua</h2>
          <ul className="timeline">{recent.map((c) => <li key={c.id}><a href={c.livePath!} target="_blank" rel="noopener">{c.title}</a> <span className="small muted">· {fmtDateTime(c.liveAt)}</span></li>)}{!recent.length && <li className="muted">Không có.</li>}</ul>
        </section>
      </div>

      <section className="panel">
        <h2>Theo dõi sau thay đổi (7 / 14 / 28 ngày)</h2>
        <p className="small muted">Hiển thị song song nội dung đã đổi và biến động chỉ số để đội SEO tự đánh giá nguyên nhân (mùa vụ, cập nhật thuật toán, quảng cáo… cũng ảnh hưởng).</p>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>URL / thay đổi</th><th>Áp dụng</th><th>Trước (28 ngày)</th>{[7, 14, 28].map((d) => <th key={d}>Sau {d} ngày</th>)}<th>Quyết định</th></tr></thead>
          <tbody>{changes.map((ch) => (
            <tr key={ch.id}>
              <td><a href={ch.path} target="_blank" rel="noopener">{ch.path}</a><div className="small">{ch.summary}</div></td>
              <td className="small">{fmtDate(ch.appliedAt)}</td>
              <td className="small">{fmtM(ch.baseline as M)}</td>
              {[7, 14, 28].map((d) => { const cp = ch.checkpoints.find((x) => x.dayOffset === d); return <td key={d} className="small">{cp?.metrics ? fmtM(cp.metrics as M) : `đến hạn ${fmtDate(cp?.dueDate)}`}</td>; })}
              <td>
                {ch.decision ? <span className="pill">{ch.decision}</span> : manage && (
                  <form action={changeDecisionAction} className="row"><input type="hidden" name="id" value={ch.id} />
                    {['KEEP', 'REVISE', 'REVERT'].map((d) => <button key={d} className="b sm" name="decision" value={d}>{d === 'KEEP' ? 'Giữ' : d === 'REVISE' ? 'Sửa tiếp' : 'Hoàn tác'}</button>)}
                  </form>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
    </>
  );
}
