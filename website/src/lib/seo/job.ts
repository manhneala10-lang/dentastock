/**
 * Vòng phản hồi SEO hằng ngày (mặc định 07:00 Asia/Ho_Chi_Minh).
 * Chạy lại an toàn: khóa theo runKey, cơ hội chống trùng bằng fingerprint, nhiệm vụ duy nhất theo (cơ hội, loại),
 * bản nháp AI tạo tối đa một lần cho mỗi nhiệm vụ.
 */
import type { JobRun, Prisma } from '@prisma/client';
import { prisma } from '../db';
import { addDays, dateOnly, vnDate, vnTime, ymd } from '../time';
import { getSettingUncached } from '../settings';
import { publishDue, snapshotOf } from '../content';
import { cleanHtml } from '../sanitize';
import { slugify } from '../slug';
import { analyze, buildBrief, windows, type MetricRow } from './analysis';
import { fetchGa4, fetchGsc, ga4Connected, gscConnected } from './google';
import { aiConnected, generateDraft } from './ai';
import { CHECKPOINT_DAYS } from './changes';
import { conversionsFor, pageAgg } from './metrics';

export const JOB = 'seo-daily';
const LOCK_MS = 15 * 60_000;
const MAX_TASKS_PER_RUN = 8;
const MAX_AI_DRAFTS_PER_RUN = 2;

export interface RunDeps {
  now?: Date;
  fetchGsc?: typeof fetchGsc;
  fetchGa4?: typeof fetchGa4;
  generateDraft?: typeof generateDraft;
  gscOn?: boolean;
  ga4On?: boolean;
  aiOn?: boolean;
}

type Log = { at: string; step: string; msg: string; level: 'info' | 'warn' | 'error' };

/** Có nên chạy theo lịch tại thời điểm này không (gọi từ cron mỗi giờ) */
export async function shouldRunScheduled(now = new Date()): Promise<{ run: boolean; reason: string; retry?: boolean }> {
  const sch = await getSettingUncached('seo-schedule', 'published');
  if (sch.paused) return { run: false, reason: 'Đang tạm dừng' };
  const { h, m } = vnTime(now);
  const [sh, sm] = sch.time.split(':').map(Number);
  if (h * 60 + m < sh * 60 + sm) return { run: false, reason: `Chưa đến giờ ${sch.time}` };
  const key = `${JOB}:${vnDate(now)}`;
  const runs = await prisma.jobRun.findMany({ where: { runKey: key }, orderBy: { attempt: 'desc' } });
  if (runs.some((r) => r.status === 'SUCCESS' || r.status === 'PARTIAL')) return { run: false, reason: 'Hôm nay đã chạy' };
  if (runs[0]?.status === 'RUNNING' && runs[0].lockedUntil && runs[0].lockedUntil > now) return { run: false, reason: 'Đang chạy' };
  if (runs.length >= sch.maxAttempts) return { run: false, reason: `Đã thử ${runs.length} lần — cần chạy lại thủ công` };
  return { run: true, reason: runs.length ? 'Thử lại sau lỗi' : 'Đến giờ', retry: runs.length > 0 };
}

export async function runSeoDaily(trigger: 'cron' | 'manual' | 'retry', deps: RunDeps = {}): Promise<JobRun> {
  const now = deps.now ?? new Date();
  const runKey = `${JOB}:${vnDate(now)}`;
  const logs: Log[] = [];
  const errors: string[] = [];
  const stats: Record<string, unknown> = {};
  const log = (step: string, msg: string, level: Log['level'] = 'info') => logs.push({ at: new Date().toISOString(), step, msg, level });

  // Khóa: không chạy song song cùng runKey
  const run = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${runKey}))`;
    const last = await tx.jobRun.findFirst({ where: { runKey }, orderBy: { attempt: 'desc' } });
    if (last?.status === 'RUNNING' && last.lockedUntil && last.lockedUntil > now) return null;
    return tx.jobRun.create({ data: { job: JOB, runKey, trigger, status: 'RUNNING', attempt: (last?.attempt ?? 0) + 1, lockedUntil: new Date(now.getTime() + LOCK_MS) } });
  });
  if (!run) throw new Error('Tác vụ SEO hôm nay đang chạy, vui lòng đợi');

  const sch = await getSettingUncached('seo-schedule', 'published');
  const gscOn = deps.gscOn ?? gscConnected();
  const ga4On = deps.ga4On ?? ga4Connected();
  const aiOn = deps.aiOn ?? aiConnected();

  try {
    // 0) Xuất bản bài đã đến giờ hẹn
    stats.published = await publishDue(now);

    // 1) Đồng bộ dữ liệu
    const today = vnDate(now);
    const sources: Record<string, unknown> = {};
    if (gscOn) {
      try {
        const latestReal = await prisma.searchMetric.findFirst({ where: { dataset: 'gsc-api' }, orderBy: { periodEnd: 'desc' } });
        const start = latestReal ? addDays(ymd(latestReal.periodEnd), -3) : addDays(today, -90); // lấy lại 3 ngày gần nhất (dữ liệu muộn)
        const end = addDays(today, -1);
        const rows = await (deps.fetchGsc ?? fetchGsc)(start, end);
        await prisma.searchMetric.deleteMany({ where: { dataset: 'gsc-api', periodStart: { gte: dateOnly(start) } } });
        for (let i = 0; i < rows.length; i += 1000) {
          await prisma.searchMetric.createMany({
            data: rows.slice(i, i + 1000).map((r) => ({ periodStart: dateOnly(r.date), periodEnd: dateOnly(r.date), query: r.query, page: r.page, clicks: r.clicks, impressions: r.impressions, avgPosition: r.avgPosition, dataset: 'gsc-api' })),
            skipDuplicates: true,
          });
        }
        const latest = rows.reduce((m, r) => (r.date > m ? r.date : m), '');
        sources.gsc = { rows: rows.length, range: [start, end], latestDate: latest || null, lagDays: latest ? Math.round((Date.parse(today) - Date.parse(latest)) / 86400_000) : null };
        log('gsc', `Đồng bộ ${rows.length} dòng Search Console (${start} → ${end}), ngày dữ liệu mới nhất ${latest || 'không có'}`);
      } catch (e) {
        errors.push(`Search Console: ${(e as Error).message}`);
        log('gsc', (e as Error).message, 'error');
      }
    } else {
      sources.gsc = { connected: false };
      log('gsc', 'Search Console chưa kết nối — dùng dữ liệu CSV đã nhập (nếu có)', 'warn');
    }
    if (ga4On) {
      try {
        const start = addDays(today, -35);
        const rows = await (deps.fetchGa4 ?? fetchGa4)(start, addDays(today, -1));
        await prisma.analyticsMetric.deleteMany({ where: { dataset: 'ga4-api', date: { gte: dateOnly(start) } } });
        await prisma.analyticsMetric.createMany({ data: rows.map((r) => ({ ...r, date: dateOnly(r.date), dataset: 'ga4-api' })), skipDuplicates: true });
        const latest = rows.reduce((m, r) => (r.date > m ? r.date : m), '');
        sources.ga4 = { rows: rows.length, latestDate: latest || null, lagDays: latest ? Math.round((Date.parse(today) - Date.parse(latest)) / 86400_000) : null };
        log('ga4', `Đồng bộ ${rows.length} dòng GA4`);
      } catch (e) {
        errors.push(`GA4: ${(e as Error).message}`);
        log('ga4', (e as Error).message, 'error');
      }
    } else {
      sources.ga4 = { connected: false };
      log('ga4', 'GA4 chưa kết nối', 'warn');
    }
    stats.sources = sources;

    // 2) Chọn bộ dữ liệu: thật trước; demo chỉ khi bật và không có dữ liệu thật
    const realLatest = await prisma.searchMetric.findFirst({ where: { isDemo: false }, orderBy: { periodEnd: 'desc' } });
    const useDemo = !realLatest && sch.useDemoData;
    const latestRow = realLatest ?? (useDemo ? await prisma.searchMetric.findFirst({ where: { isDemo: true }, orderBy: { periodEnd: 'desc' } }) : null);
    stats.dataMode = latestRow ? (useDemo ? 'demo' : 'real') : 'none';
    if (!latestRow) {
      log('analyze', 'Chưa có dữ liệu Search Console (API hoặc CSV) để phân tích', 'warn');
    } else {
      const latest = ymd(latestRow.periodEnd);
      const w = windows(latest);
      const load = async (win: { start: string; end: string }): Promise<MetricRow[]> =>
        prisma.searchMetric.findMany({
          where: { isDemo: useDemo, periodStart: { gte: dateOnly(win.start) }, periodEnd: { lte: dateOnly(win.end) } },
          select: { query: true, page: true, clicks: true, impressions: true, avgPosition: true },
        });
      const [cur28, prev28, cur7, prev7, keywords, contents] = await Promise.all([
        load(w.cur28), load(w.prev28), load(w.cur7), load(w.prev7),
        prisma.keyword.findMany(),
        prisma.content.findMany({ where: { livePath: { not: null } }, select: { livePath: true, title: true, focusKeyword: true, liveAt: true, type: true } }),
      ]);
      stats.window = { latest, ...w };
      stats.rowsAnalyzed = { cur28: cur28.length, prev28: prev28.length, cur7: cur7.length, prev7: prev7.length };
      const drafts = analyze({
        latest, cur28, prev28, cur7, prev7, now,
        keywords: keywords.map((k) => ({ term: k.term, cluster: k.cluster, intent: k.intent, targetPath: k.targetPath, priority: k.priority })),
        contents: contents.map((c) => ({ path: c.livePath!, title: c.title, focusKeyword: c.focusKeyword, liveAt: c.liveAt, type: c.type })),
      });
      log('analyze', `Phân tích ${latest} (độ trễ ${Math.round((Date.parse(today) - Date.parse(latest)) / 86400_000)} ngày): ${drafts.length} cơ hội`);

      // 3) Lưu cơ hội (chống trùng theo fingerprint)
      let created = 0, updated = 0;
      for (const d of drafts) {
        const fp = (useDemo ? 'demo:' : '') + d.fingerprint;
        const existing = await prisma.opportunity.findUnique({ where: { fingerprint: fp } });
        const data = {
          type: d.type, query: d.query, page: d.page, windowStart: dateOnly(d.window.start), windowEnd: dateOnly(d.window.end),
          metrics: d.metrics as Prisma.InputJsonValue, reason: d.reason, action: d.action, score: d.score, isDemo: useDemo, lastSeenRunId: run.id,
        };
        if (existing) {
          await prisma.opportunity.update({ where: { id: existing.id }, data });
          updated++;
        } else {
          await prisma.opportunity.create({ data: { ...data, fingerprint: fp, firstSeenRunId: run.id } });
          created++;
        }
      }
      stats.opportunities = { found: drafts.length, created, updated };

      // 4) Đưa vào hàng đợi biên tập — top N cơ hội OPEN chưa có nhiệm vụ
      const open = await prisma.opportunity.findMany({ where: { status: 'OPEN', isDemo: useDemo, tasks: { none: {} } }, orderBy: { score: 'desc' }, take: MAX_TASKS_PER_RUN });
      let tasks = 0;
      for (const [i, o] of open.entries()) {
        const draft = drafts.find((d) => (useDemo ? 'demo:' : '') + d.fingerprint === o.fingerprint);
        const taskType = draft?.taskType ?? 'UPDATE_POST';
        const related = await prisma.content.findMany({
          where: { livePath: { not: null }, type: { in: ['SERVICE', 'POST'] }, ...(o.query ? { title: { contains: o.query.split(' ').slice(0, 2).join(' '), mode: 'insensitive' } } : {}) },
          select: { title: true, livePath: true }, take: 5,
        });
        const content = o.page ? await prisma.content.findUnique({ where: { livePath: o.page }, select: { id: true } }) : null;
        const brief = buildBrief({ type: o.type, query: o.query, page: o.page, metrics: o.metrics as Record<string, number>, reason: o.reason }, related.map((r) => ({ title: r.title, path: r.livePath! })));
        try {
          await prisma.seoTask.create({
            data: {
              type: taskType, title: `${labelTask(taskType)}: ${o.query ?? o.page}`, opportunityId: o.id, contentId: content?.id, targetPath: o.page,
              brief: brief as unknown as Prisma.InputJsonValue, dueDate: dateOnly(addDays(today, 1 + Math.floor(i / 2))),
            },
          });
          await prisma.opportunity.update({ where: { id: o.id }, data: { status: 'QUEUED' } });
          tasks++;
        } catch (e) {
          if ((e as { code?: string }).code !== 'P2002') throw e; // đã có nhiệm vụ → bỏ qua
        }
      }
      stats.tasksQueued = tasks;
      log('queue', `Thêm ${tasks} nhiệm vụ vào lịch biên tập`);
    }

    // 5) Bản nháp AI cho nhiệm vụ bài mới (nếu có kết nối AI hợp lệ)
    if (aiOn) {
      const pending = await prisma.seoTask.findMany({ where: { type: 'NEW_ARTICLE', draftContentId: null, status: 'TODO', opportunity: { isDemo: false } }, take: MAX_AI_DRAFTS_PER_RUN, orderBy: { createdAt: 'asc' } });
      let made = 0;
      for (const t of pending) {
        try {
          await createAiDraftForTask(t.id, deps.generateDraft);
          made++;
        } catch (e) {
          errors.push(`AI (${t.title}): ${(e as Error).message}`);
          log('ai', (e as Error).message, 'error');
        }
      }
      stats.aiDrafts = made;
    } else {
      stats.aiDrafts = 'not_connected';
    }

    // 6) Mốc đánh giá sau thay đổi 7/14/28 ngày
    stats.checkpoints = await evaluateCheckpoints(now);

    const status = errors.length ? 'PARTIAL' : 'SUCCESS';
    return prisma.jobRun.update({ where: { id: run.id }, data: { status, finishedAt: new Date(), stats: stats as Prisma.InputJsonValue, errors, log: logs as unknown as Prisma.InputJsonValue, lockedUntil: null } });
  } catch (e) {
    errors.push((e as Error).message);
    log('run', (e as Error).message, 'error');
    return prisma.jobRun.update({ where: { id: run.id }, data: { status: 'FAILED', finishedAt: new Date(), stats: stats as Prisma.InputJsonValue, errors, log: logs as unknown as Prisma.InputJsonValue, lockedUntil: null } });
  }
}

export function labelTask(t: string) {
  return ({ UPDATE_POST: 'Cập nhật bài', IMPROVE_META: 'Cải thiện title/meta', ADD_FAQ: 'Bổ sung FAQ', ADD_INTERNAL_LINKS: 'Thêm liên kết nội bộ', NEW_ARTICLE: 'Bài mới', MERGE_CONTENT: 'Gộp/tách nội dung' } as Record<string, string>)[t] ?? t;
}

/** Tạo bản nháp AI cho 1 nhiệm vụ (idempotent: đã có draftContentId thì trả về luôn) */
export async function createAiDraftForTask(taskId: string, gen: typeof generateDraft = generateDraft) {
  const t = await prisma.seoTask.findUniqueOrThrow({ where: { id: taskId } });
  if (t.draftContentId) return t.draftContentId;
  const d = await gen(t.brief);
  const base = slugify(d.title) || `bai-moi-${t.id.slice(-6)}`;
  let slug = base;
  for (let i = 2; await prisma.content.findFirst({ where: { OR: [{ path: `/${slug}/` }, { livePath: `/${slug}/` }] } }); i++) slug = `${base}-${i}`;
  const author = await prisma.author.findUnique({ where: { id: 'author-org' } });
  const c = await prisma.content.create({
    data: {
      type: 'POST', slug, path: `/${slug}/`, title: d.title, body: cleanHtml(d.html), metaDescription: d.metaDescription || null,
      focusKeyword: (t.brief as { targetQuery?: string })?.targetQuery ?? null, status: 'DRAFT', aiGenerated: true, requiresMedicalReview: true,
      source: `seo-ai:${d.model}`, authorId: author?.id ?? null,
    },
  });
  await prisma.contentRevision.create({ data: { contentId: c.id, version: 1, snapshot: snapshotOf(c) as unknown as Prisma.InputJsonValue, note: `Bản nháp AI (${d.model}) từ nhiệm vụ SEO` } });
  // Cập nhật có điều kiện để 2 tiến trình không gắn 2 bản nháp
  const upd = await prisma.seoTask.updateMany({ where: { id: t.id, draftContentId: null }, data: { draftContentId: c.id, status: 'WAITING_REVIEW' } });
  if (!upd.count) {
    await prisma.content.delete({ where: { id: c.id } });
    return (await prisma.seoTask.findUniqueOrThrow({ where: { id: t.id } })).draftContentId!;
  }
  return c.id;
}

export async function evaluateCheckpoints(now = new Date()) {
  const due = await prisma.seoCheckpoint.findMany({ where: { evaluatedAt: null, dueDate: { lte: dateOnly(vnDate(now)) } }, include: { change: true } });
  let n = 0;
  for (const cp of due) {
    const applied = vnDate(cp.change.appliedAt);
    const start = applied;
    const end = addDays(applied, cp.dayOffset - 1);
    const m = { window: { start, end }, ...(await pageAgg(cp.change.path, start, end)), ...(await conversionsFor(cp.change.path, start, end)) };
    await prisma.seoCheckpoint.update({ where: { id: cp.id }, data: { metrics: m as unknown as Prisma.InputJsonValue, evaluatedAt: now } });
    n++;
  }
  return n;
}

/** Nhập CSV Search Console cho một kỳ */
export async function importGscCsv(rows: { date: string | null; query: string; page: string; clicks: number; impressions: number; avgPosition: number }[], periodStart: string, periodEnd: string, filename: string, userId: string) {
  const imp = await prisma.dataImport.create({ data: { source: 'gsc-csv', filename, periodStart: dateOnly(periodStart), periodEnd: dateOnly(periodEnd), rows: rows.length, userId } });
  const dataset = `gsc-csv:${imp.id}`;
  // Thay thế lần nhập trước cho cùng kỳ & cùng loại (chống trùng khi nhập lại)
  const kind = rows[0] ? (rows[0].query && rows[0].page ? 'detail' : rows[0].query ? 'query' : 'page') : 'empty';
  const prev = await prisma.dataImport.findMany({ where: { source: 'gsc-csv', periodStart: dateOnly(periodStart), periodEnd: dateOnly(periodEnd), NOT: { id: imp.id }, filename: { endsWith: `#${kind}` } } });
  if (prev.length) await prisma.searchMetric.deleteMany({ where: { dataset: { in: prev.map((p) => `gsc-csv:${p.id}`) } } });
  await prisma.dataImport.update({ where: { id: imp.id }, data: { filename: `${filename}#${kind}` } });
  await prisma.searchMetric.createMany({
    data: rows.map((r) => ({
      periodStart: dateOnly(r.date ?? periodStart), periodEnd: dateOnly(r.date ?? periodEnd), query: r.query, page: r.page,
      clicks: r.clicks, impressions: r.impressions, avgPosition: r.avgPosition, dataset,
    })),
    skipDuplicates: true,
  });
  return imp;
}

/** Dữ liệu demo tổng hợp — luôn gắn isDemo, không trộn vào báo cáo thật */
export async function generateDemoData(now = new Date()) {
  await prisma.searchMetric.deleteMany({ where: { isDemo: true } });
  const pages = await prisma.content.findMany({ where: { livePath: { not: null }, type: { in: ['SERVICE', 'POST'] } }, select: { livePath: true, title: true }, take: 40, orderBy: { liveAt: 'desc' } });
  const qs = ['niềng răng thái bình', 'trồng răng implant giá bao nhiêu', 'bọc răng sứ thái bình', 'nhổ răng khôn có đau không', 'nha khoa đức hậu', 'niềng răng khay trong suốt', 'mặt dán sứ veneer', 'ghép xương răng implant', 'tẩy trắng răng tại nhà', 'nha khoa uy tín hưng yên'];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const data: Prisma.SearchMetricCreateManyInput[] = [];
  const latest = addDays(vnDate(now), -3);
  for (let d = 0; d < 60; d++) {
    const date = addDays(latest, -d);
    for (const [i, q] of qs.entries()) {
      const p = pages[(i * 3) % Math.max(pages.length, 1)]?.livePath ?? '/';
      const decline = i === 2 && d < 7 ? 0.3 : 1;
      const impr = Math.round((20 + rnd() * 40) * (i === 1 ? 3 : 1));
      const pos = i === 1 ? 6 + rnd() : i === 9 ? 24 + rnd() * 4 : 3 + rnd() * 8;
      const ctr = i === 1 ? 0.004 : 0.03 + rnd() * 0.05;
      data.push({ periodStart: dateOnly(date), periodEnd: dateOnly(date), query: q, page: p, clicks: Math.round(impr * ctr * decline), impressions: impr, avgPosition: pos, dataset: 'demo', isDemo: true });
      if (i === 3 && pages[5]) data.push({ periodStart: dateOnly(date), periodEnd: dateOnly(date), query: q, page: pages[5].livePath!, clicks: 1, impressions: Math.round(impr * 0.6), avgPosition: pos + 2, dataset: 'demo', isDemo: true });
    }
  }
  await prisma.searchMetric.createMany({ data, skipDuplicates: true });
  return data.length;
}

export { CHECKPOINT_DAYS };
