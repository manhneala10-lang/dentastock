import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/db';
import { importGscCsv, runSeoDaily, shouldRunScheduled, evaluateCheckpoints, createAiDraftForTask } from '@/lib/seo/job';
import { approveAndPublish, saveContent } from '@/lib/content';
import { publishSetting, saveDraft } from '@/lib/settings';
import { DEFAULT_SEO_SCHEDULE } from '@/lib/settings-defaults';
import { addDays, vnDate, vnToUtc } from '@/lib/time';
import { makeUser, resetDb } from '../helpers';

beforeEach(resetDb);

async function seedSite() {
  const admin = await makeUser('ADMIN');
  const svc = await saveContent(admin, { type: 'SERVICE', title: 'Cấy ghép Implant', slug: 'cay-ghep-implant', requiresMedicalReview: false });
  await approveAndPublish(admin, svc.id);
  return admin;
}
function gscRows(latest: string) {
  const rows = [];
  for (let d = 0; d < 56; d++) {
    const date = addDays(latest, -d);
    rows.push({ date, query: 'trồng răng implant giá', page: '/dich-vu/cay-ghep-implant/', clicks: 0, impressions: 40, avgPosition: 5 });
    rows.push({ date, query: 'niềng răng cho người lớn tuổi', page: '/', clicks: 0, impressions: 5, avgPosition: 30 });
  }
  return rows;
}

describe('Luồng 4 & 6: đề xuất SEO hằng ngày, brief, theo dõi sau đăng, chạy lại không trùng', () => {
  it('đồng bộ GSC (mock) → cơ hội → nhiệm vụ → chạy lại không trùng', async () => {
    await seedSite();
    const now = new Date();
    const latest = addDays(vnDate(now), -3);
    const fetchGsc = vi.fn(async () => gscRows(latest));
    const run1 = await runSeoDaily('manual', { now, gscOn: true, ga4On: false, aiOn: false, fetchGsc });
    expect(run1.status).toBe('SUCCESS');
    const s = run1.stats as { dataMode: string; sources: { gsc: { latestDate: string; lagDays: number } } };
    expect(s.dataMode).toBe('real');
    expect(s.sources.gsc).toMatchObject({ latestDate: latest, lagDays: 3 });
    const opps = await prisma.opportunity.findMany();
    expect(opps.map((o) => o.type)).toEqual(expect.arrayContaining(['LOW_CTR', 'CONTENT_GAP']));
    const tasks = await prisma.seoTask.findMany();
    expect(tasks.length).toBe(opps.length);
    const gap = tasks.find((t) => t.type === 'NEW_ARTICLE')!;
    expect((gap.brief as { targetQuery: string; outline: string[] }).targetQuery).toBe('niềng răng cho người lớn tuổi');
    expect(JSON.stringify(gap.brief)).not.toMatch(/0\d{9}/); // brief không chứa SĐT

    const run2 = await runSeoDaily('manual', { now, gscOn: true, ga4On: false, aiOn: false, fetchGsc });
    expect(run2.attempt).toBe(2);
    expect(await prisma.opportunity.count()).toBe(opps.length);
    expect(await prisma.seoTask.count()).toBe(tasks.length);
    expect(await prisma.searchMetric.count()).toBe(gscRows(latest).length); // không nhân đôi dữ liệu

    // AI: tạo bản nháp 1 lần, không trùng khi gọi lại
    const gen = vi.fn(async () => ({ title: 'Niềng răng cho người lớn tuổi', metaDescription: 'm', html: '<p>Nháp</p>', model: 'test' }));
    const c1 = await createAiDraftForTask(gap.id, gen);
    const c2 = await createAiDraftForTask(gap.id, gen);
    expect(c1).toBe(c2);
    expect(gen).toHaveBeenCalledTimes(1);
    const draft = await prisma.content.findUniqueOrThrow({ where: { id: c1 } });
    expect(draft).toMatchObject({ status: 'DRAFT', aiGenerated: true, requiresMedicalReview: true, livePath: null });
  });

  it('lỗi nguồn dữ liệu được ghi nhận, lịch chạy & thử lại có giới hạn', async () => {
    await seedSite();
    const u = await makeUser('SEO', 'seo2@t.local');
    await saveDraft('seo-schedule', { ...DEFAULT_SEO_SCHEDULE, maxAttempts: 2 }, u.id);
    await publishSetting('seo-schedule', u.id);
    const today = vnDate();
    expect((await shouldRunScheduled(vnToUtc(today, '06:59'))).run).toBe(false);
    expect((await shouldRunScheduled(vnToUtc(today, '07:05'))).run).toBe(true);
    const failing = vi.fn(async () => { throw new Error('403 thiếu quyền'); });
    const r = await runSeoDaily('cron', { now: vnToUtc(today, '07:05'), gscOn: true, ga4On: false, aiOn: false, fetchGsc: failing });
    expect(r.status).toBe('PARTIAL');
    expect(r.errors).toEqual([expect.stringContaining('403')]);
    // PARTIAL tính là đã chạy trong ngày
    expect((await shouldRunScheduled(vnToUtc(today, '08:00'))).run).toBe(false);
    await saveDraft('seo-schedule', { ...DEFAULT_SEO_SCHEDULE, paused: true }, u.id);
    await publishSetting('seo-schedule', u.id);
    expect((await shouldRunScheduled(vnToUtc(today, '09:00'))).reason).toBe('Đang tạm dừng');
  });

  it('nhập CSV Search Console thay thế lần nhập trước cùng kỳ; mốc 7/14/28 ngày ghi chỉ số', async () => {
    const admin = await seedSite();
    const rows = [{ date: null, query: '', page: '/dich-vu/cay-ghep-implant/', clicks: 10, impressions: 500, avgPosition: 6 }];
    await importGscCsv(rows, '2026-10-01', '2026-10-28', 'Pages.csv', admin.id);
    await importGscCsv(rows, '2026-10-01', '2026-10-28', 'Pages.csv', admin.id);
    expect(await prisma.searchMetric.count()).toBe(1);
    const ch = await prisma.seoChange.findFirstOrThrow();
    const cp7 = await prisma.seoCheckpoint.findFirstOrThrow({ where: { changeId: ch.id, dayOffset: 7 } });
    expect(await evaluateCheckpoints(new Date(cp7.dueDate.getTime() + 86400_000))).toBeGreaterThanOrEqual(1);
    expect((await prisma.seoCheckpoint.findUniqueOrThrow({ where: { id: cp7.id } })).metrics).toMatchObject({ clicks: 0 });
  });

  it('không có dữ liệu → báo rõ, không bịa cơ hội', async () => {
    const r = await runSeoDaily('manual', { gscOn: false, ga4On: false, aiOn: false });
    expect((r.stats as { dataMode: string }).dataMode).toBe('none');
    expect(await prisma.opportunity.count()).toBe(0);
  });
});
