/**
 * Phân tích cơ hội SEO — hàm thuần, dễ kiểm thử.
 * Lưu ý thuật ngữ: "vị trí trung bình" (average position) là chỉ số của Search Console,
 * KHÔNG phải thứ hạng cố định; không dùng để cam kết "lên top".
 */
import type { OpportunityType, SeoTaskType } from '@prisma/client';
import { addDays } from '../time';

export interface MetricRow { query: string; page: string; clicks: number; impressions: number; avgPosition: number }
export interface Window { start: string; end: string }
export interface KeywordRef { term: string; cluster: string; intent: string; targetPath: string | null; priority: number }
export interface ContentRef { path: string; title: string; focusKeyword: string | null; liveAt: Date | null; type: string }

export interface OpportunityDraft {
  type: OpportunityType;
  fingerprint: string;
  query: string | null;
  page: string | null;
  window: Window;
  metrics: Record<string, number | string | null>;
  reason: string;
  action: string;
  taskType: SeoTaskType;
  score: number;
}

export function windows(latest: string) {
  return {
    cur7: { start: addDays(latest, -6), end: latest },
    prev7: { start: addDays(latest, -13), end: addDays(latest, -7) },
    cur28: { start: addDays(latest, -27), end: latest },
    prev28: { start: addDays(latest, -55), end: addDays(latest, -28) },
  };
}

/** CTR kỳ vọng thô theo vị trí trung bình (tham chiếu nội bộ để phát hiện CTR thấp bất thường) */
export function expectedCtr(pos: number): number {
  if (pos <= 1.5) return 0.25;
  if (pos <= 2.5) return 0.14;
  if (pos <= 3.5) return 0.09;
  if (pos <= 5) return 0.06;
  if (pos <= 7) return 0.04;
  if (pos <= 10) return 0.025;
  if (pos <= 15) return 0.012;
  return 0.005;
}

interface Agg { clicks: number; impressions: number; posW: number }
const agg = () => ({ clicks: 0, impressions: 0, posW: 0 });
function group<K extends string>(rows: MetricRow[], key: (r: MetricRow) => K) {
  const m = new Map<K, Agg>();
  for (const r of rows) {
    const k = key(r);
    const a = m.get(k) ?? agg();
    a.clicks += r.clicks;
    a.impressions += r.impressions;
    a.posW += r.avgPosition * r.impressions;
    m.set(k, a);
  }
  return m;
}
const pos = (a: Agg) => (a.impressions ? a.posW / a.impressions : 0);
const ctr = (a: Agg) => (a.impressions ? a.clicks / a.impressions : 0);
const r1 = (n: number) => Math.round(n * 10) / 10;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const norm = (s: string) => s.normalize('NFC').toLowerCase().trim();

/** Trọng số theo mức liên quan dịch vụ & khả năng tạo lịch hẹn */
export function relevanceWeight(text: string, keywords: KeywordRef[]): number {
  const t = norm(text);
  const k = keywords.find((x) => t.includes(norm(x.term)) || norm(x.term).includes(t));
  let w = 1;
  if (/implant|niềng|chỉnh nha|răng sứ|veneer|răng khôn|mắc cài|invisalign/.test(t)) w = 1.6;
  if (k) w = Math.max(w, k.priority === 1 ? 1.8 : 1.3);
  if (/giá|chi phí|bảng giá|ở đâu|thái bình|hưng yên|địa chỉ|tốt nhất|uy tín/.test(t)) w *= 1.3; // ý định thương mại/địa phương
  if (/đức hậu|duc hau/.test(t)) w *= 0.6; // thương hiệu: thường đã chuyển đổi tốt
  return w;
}

export interface AnalysisInput {
  latest: string;
  cur28: MetricRow[];
  prev28: MetricRow[];
  cur7: MetricRow[];
  prev7: MetricRow[];
  keywords: KeywordRef[];
  contents: ContentRef[];
  now?: Date;
  thresholds?: Partial<typeof DEFAULT_THRESHOLDS>;
}
export const DEFAULT_THRESHOLDS = {
  lowCtrMinImpr: 100,
  lowCtrMaxPos: 15,
  lowCtrRatio: 0.6,
  gapMinImpr: 40,
  gapMinPos: 15,
  declineMinClicks: 10,
  declineRatio: 0.3,
  staleMonths: 12,
  staleMinImpr: 80,
  cannibalMinImpr: 20,
  cannibalShare: 0.2,
};

export function analyze(input: AnalysisInput): OpportunityDraft[] {
  const T = { ...DEFAULT_THRESHOLDS, ...input.thresholds };
  const w = windows(input.latest);
  const out: OpportunityDraft[] = [];
  const kw = input.keywords;

  // 1) URL nhiều hiển thị nhưng CTR thấp (28 ngày)
  const byPage28 = group(input.cur28, (r) => r.page);
  for (const [page, a] of byPage28) {
    if (!page || a.impressions < T.lowCtrMinImpr) continue;
    const p = pos(a);
    if (p > T.lowCtrMaxPos) continue;
    const exp = expectedCtr(p);
    const c = ctr(a);
    if (c >= exp * T.lowCtrRatio) continue;
    const topQ = [...group(input.cur28.filter((r) => r.page === page), (r) => r.query)].sort((x, y) => y[1].impressions - x[1].impressions)[0]?.[0] ?? '';
    const gain = a.impressions * (exp - c);
    out.push({
      type: 'LOW_CTR', fingerprint: `LOW_CTR|${page}`, query: topQ || null, page, window: w.cur28, taskType: 'IMPROVE_META',
      metrics: { impressions: a.impressions, clicks: a.clicks, ctr: r1(c * 1000) / 1000, avgPosition: r1(p), expectedCtr: exp },
      reason: `${a.impressions} lượt hiển thị, CTR ${pct(c)} thấp so với mức tham chiếu ~${pct(exp)} ở vị trí trung bình ${r1(p)} (28 ngày ${w.cur28.start} → ${w.cur28.end}).`,
      action: `Viết lại title/meta description theo truy vấn chính “${topQ}”, nêu rõ lợi ích, địa điểm và lời kêu gọi đặt lịch.`,
      score: gain * relevanceWeight(`${topQ} ${page}`, kw),
    });
  }

  // 2) Truy vấn có nhu cầu nhưng thiếu trang phù hợp (khoảng trống nội dung)
  const byQuery28 = group(input.cur28, (r) => r.query);
  const titles = input.contents.map((c) => norm(`${c.title} ${c.focusKeyword ?? ''}`));
  for (const [q, a] of byQuery28) {
    if (!q || a.impressions < T.gapMinImpr) continue;
    const p = pos(a);
    if (p < T.gapMinPos) continue;
    const tokens = norm(q).split(/\s+/).filter((t) => t.length > 2);
    const covered = titles.some((t) => tokens.length > 0 && tokens.filter((x) => t.includes(x)).length / tokens.length >= 0.8);
    if (covered) continue;
    out.push({
      type: 'CONTENT_GAP', fingerprint: `CONTENT_GAP|${norm(q)}`, query: q, page: null, window: w.cur28, taskType: 'NEW_ARTICLE',
      metrics: { impressions: a.impressions, clicks: a.clicks, avgPosition: r1(p) },
      reason: `Truy vấn “${q}” có ${a.impressions} lượt hiển thị trong 28 ngày nhưng vị trí trung bình ${r1(p)} và chưa có trang nào tập trung vào chủ đề này.`,
      action: 'Tạo brief và bản nháp bài mới (cần bác sĩ duyệt chuyên môn), liên kết về trang dịch vụ liên quan.',
      score: a.impressions * 0.03 * relevanceWeight(q, kw),
    });
  }

  // 3) Trang giảm hiệu suất (7 và 28 ngày so với kỳ trước)
  for (const [label, cur, prev, win] of [
    ['7 ngày', input.cur7, input.prev7, w.cur7],
    ['28 ngày', input.cur28, input.prev28, w.cur28],
  ] as const) {
    const c = group(cur, (r) => r.page);
    const p = group(prev, (r) => r.page);
    for (const [page, b] of p) {
      if (!page || b.clicks < T.declineMinClicks) continue;
      const a = c.get(page) ?? agg();
      const drop = (b.clicks - a.clicks) / b.clicks;
      if (drop < T.declineRatio) continue;
      out.push({
        type: 'DECLINING', fingerprint: `DECLINING|${page}`, query: null, page, window: win, taskType: 'UPDATE_POST',
        metrics: { period: label, clicksNow: a.clicks, clicksBefore: b.clicks, imprNow: a.impressions, imprBefore: b.impressions, posNow: r1(pos(a)), posBefore: r1(pos(b)) },
        reason: `Lượt nhấp ${label} giảm ${Math.round(drop * 100)}% (${b.clicks} → ${a.clicks}); vị trí trung bình ${r1(pos(b))} → ${r1(pos(a))}.`,
        action: 'Kiểm tra truy vấn bị mất, cập nhật nội dung/FAQ, bổ sung liên kết nội bộ từ trang dịch vụ.',
        score: (b.clicks - a.clicks) * relevanceWeight(page, kw),
      });
    }
  }

  // 4) Nội dung cần cập nhật (cũ nhưng còn nhu cầu tìm kiếm)
  const now = input.now ?? new Date();
  const staleBefore = new Date(now.getTime() - T.staleMonths * 30 * 86400_000);
  for (const ct of input.contents) {
    if (!ct.liveAt || ct.liveAt > staleBefore) continue;
    const a = byPage28.get(ct.path);
    if (!a || a.impressions < T.staleMinImpr) continue;
    const p = pos(a);
    if (p < 3 || p > 25) continue;
    out.push({
      type: 'STALE_CONTENT', fingerprint: `STALE_CONTENT|${ct.path}`, query: null, page: ct.path, window: w.cur28, taskType: 'UPDATE_POST',
      metrics: { impressions: a.impressions, clicks: a.clicks, avgPosition: r1(p), lastUpdated: ct.liveAt.toISOString().slice(0, 10) },
      reason: `Bài cập nhật lần cuối ${ct.liveAt.toISOString().slice(0, 10)}, vẫn có ${a.impressions} lượt hiển thị/28 ngày ở vị trí trung bình ${r1(p)}.`,
      action: 'Rà soát thông tin chuyên môn, cập nhật số liệu/hình ảnh, ghi ngày cập nhật và người duyệt.',
      score: a.impressions * 0.01 * relevanceWeight(ct.title, kw),
    });
  }

  // 5) Nhiều trang cạnh tranh cùng truy vấn
  const qp = new Map<string, Map<string, number>>();
  for (const r of input.cur28) {
    if (!r.query || !r.page) continue;
    const m = qp.get(r.query) ?? new Map<string, number>();
    m.set(r.page, (m.get(r.page) ?? 0) + r.impressions);
    qp.set(r.query, m);
  }
  for (const [q, pages] of qp) {
    const total = [...pages.values()].reduce((s, x) => s + x, 0);
    const comp = [...pages].filter(([, i]) => i >= T.cannibalMinImpr && i / total >= T.cannibalShare).sort((a, b) => b[1] - a[1]);
    if (comp.length < 2) continue;
    out.push({
      type: 'CANNIBALIZATION', fingerprint: `CANNIBALIZATION|${norm(q)}`, query: q, page: comp[0][0], window: w.cur28, taskType: 'MERGE_CONTENT',
      metrics: { totalImpressions: total, pages: comp.map(([p, i]) => `${p} (${i})`).join(' ; ') },
      reason: `${comp.length} URL cùng nhận hiển thị cho “${q}”: ${comp.map(([p]) => p).join(', ')}.`,
      action: 'Chọn 1 URL chính; gộp nội dung trùng ý định tìm kiếm hoặc đổi trọng tâm bài còn lại, cập nhật liên kết nội bộ/canonical.',
      score: total * 0.02 * relevanceWeight(q, kw),
    });
  }
  // Từ khóa chính trùng nhau giữa các nội dung (không cần dữ liệu GSC)
  const byFk = new Map<string, ContentRef[]>();
  for (const c of input.contents) if (c.focusKeyword) byFk.set(norm(c.focusKeyword), [...(byFk.get(norm(c.focusKeyword)) ?? []), c]);
  for (const [k, list] of byFk) {
    if (list.length < 2 || out.some((o) => o.fingerprint === `CANNIBALIZATION|${k}`)) continue;
    out.push({
      type: 'CANNIBALIZATION', fingerprint: `CANNIBALIZATION|${k}`, query: k, page: list[0].path, window: w.cur28, taskType: 'MERGE_CONTENT',
      metrics: { pages: list.map((c) => c.path).join(' ; ') },
      reason: `${list.length} nội dung cùng đặt từ khóa chính “${k}”.`,
      action: 'Phân tách ý định tìm kiếm hoặc gộp nội dung.',
      score: 5 * relevanceWeight(k, kw),
    });
  }

  // Một URL/truy vấn chỉ giữ cơ hội có điểm cao nhất trong cùng loại
  const best = new Map<string, OpportunityDraft>();
  for (const o of out) if (!best.has(o.fingerprint) || best.get(o.fingerprint)!.score < o.score) best.set(o.fingerprint, o);
  return [...best.values()].map((o) => ({ ...o, score: Math.round(o.score * 100) / 100 })).sort((a, b) => b.score - a.score);
}

/** Brief cho bài mới/cập nhật — chỉ dùng dữ liệu tổng hợp, không có thông tin khách hàng */
export function buildBrief(o: Pick<OpportunityDraft, 'type' | 'query' | 'page' | 'metrics' | 'reason'>, related: { title: string; path: string }[]) {
  const q = o.query ?? '';
  return {
    targetQuery: q,
    intent: /giá|chi phí|bao nhiêu/.test(q) ? 'Thương mại – so sánh chi phí' : /ở đâu|thái bình|hưng yên|địa chỉ/.test(q) ? 'Địa phương' : 'Thông tin',
    targetPath: o.page,
    evidence: o.reason,
    outline: [
      `Mở bài: trả lời trực tiếp câu hỏi “${q || 'chủ đề'}” trong 2–3 câu`,
      'Giải thích tình trạng/nguyên nhân (cần bác sĩ duyệt)',
      'Các phương án điều trị và khi nào phù hợp (không cam kết kết quả)',
      'Quy trình tại Nha khoa Đức Hậu và thiết bị hỗ trợ',
      'Chi phí tham khảo → dẫn về /bang-gia/ (không nêu giá chưa xác nhận)',
      'FAQ 3–5 câu',
      'Lời kêu gọi đặt lịch/gọi hotline',
    ],
    internalLinks: related.slice(0, 5),
    compliance: [
      'Không cam kết kết quả điều trị, không dùng “tốt nhất/số 1” nếu không có căn cứ',
      'Mọi thông tin chẩn đoán, chỉ định, kết quả lâm sàng phải được bác sĩ duyệt',
      'Chỉ trích dẫn nguồn đã phê duyệt',
    ],
  };
}
