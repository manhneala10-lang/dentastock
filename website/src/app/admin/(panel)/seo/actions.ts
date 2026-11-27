'use server';
import type { OpportunityStatus, SearchIntent, SeoTaskStatus } from '@prisma/client';
import { requirePermission } from '@/lib/auth';
import { bool, guarded, str } from '@/lib/admin';
import { prisma } from '@/lib/db';
import { audit } from '@/lib/audit';
import { DomainError } from '@/lib/errors';
import { normPath } from '@/lib/slug';
import { publishSetting, saveDraft } from '@/lib/settings';
import { createAiDraftForTask, generateDemoData, importGscCsv, runSeoDaily } from '@/lib/seo/job';
import { parseGscCsv } from '@/lib/seo/csv';
import { aiConnected } from '@/lib/seo/ai';
import { env } from '@/lib/env';

export async function runNowAction() {
  await guarded('/admin/seo/', async () => {
    const u = await requirePermission('seo.manage');
    const r = await runSeoDaily('manual');
    await audit(u.id, 'SEO_RUN_MANUAL', 'JobRun', r.id, { status: r.status });
    return { msg: `Đã chạy: ${r.status}${(r.errors as string[]).length ? ' — ' + (r.errors as string[]).join('; ') : ''}` };
  });
}

export async function scheduleAction(fd: FormData) {
  await guarded('/admin/seo/', async () => {
    const u = await requirePermission('seo.manage');
    await saveDraft('seo-schedule', { time: str(fd, 'time'), timezone: 'Asia/Ho_Chi_Minh', paused: bool(fd, 'paused'), maxAttempts: Number(str(fd, 'maxAttempts') || 3), useDemoData: bool(fd, 'useDemoData') }, u.id);
    await publishSetting('seo-schedule', u.id, 'Cập nhật lịch chạy SEO');
    return { msg: 'Đã lưu lịch chạy' };
  });
}

export async function opportunityAction(fd: FormData) {
  await guarded(str(fd, 'back') || '/admin/seo/', async () => {
    const u = await requirePermission('seo.manage');
    const id = str(fd, 'id');
    await prisma.opportunity.update({ where: { id }, data: { status: str(fd, 'status') as OpportunityStatus } });
    await audit(u.id, 'SEO_OPPORTUNITY', 'Opportunity', id, { status: str(fd, 'status') });
    return { msg: 'Đã cập nhật cơ hội' };
  });
}

export async function taskAction(fd: FormData) {
  const back = str(fd, 'back') || '/admin/seo/lich/';
  await guarded(back, async () => {
    const u = await requirePermission('seo.manage');
    const id = str(fd, 'id');
    const op = str(fd, 'op');
    if (op === 'ai') {
      if (!aiConnected()) throw new DomainError('AI_OFF', 'Chưa kết nối API AI (ANTHROPIC_API_KEY)');
      const cid = await createAiDraftForTask(id);
      await audit(u.id, 'SEO_AI_DRAFT', 'SeoTask', id, { contentId: cid });
      return { to: `/admin/noi-dung/${cid}/`, msg: 'Đã tạo bản nháp AI — cần duyệt chuyên môn trước khi xuất bản' };
    }
    if (op === 'draft') {
      const t = await prisma.seoTask.findUniqueOrThrow({ where: { id } });
      if (t.draftContentId) return { to: `/admin/noi-dung/${t.draftContentId}/`, msg: 'Nhiệm vụ đã có bản nháp' };
      const brief = (t.brief ?? {}) as { targetQuery?: string; outline?: string[]; evidence?: string };
      const title = brief.targetQuery ? brief.targetQuery.charAt(0).toUpperCase() + brief.targetQuery.slice(1) : t.title;
      const slug = `nhap-${id.slice(-8)}`;
      const c = await prisma.content.create({
        data: { type: 'POST', slug, path: `/${slug}/`, title, focusKeyword: brief.targetQuery ?? null, status: 'DRAFT', source: 'seo-brief', createdById: u.id,
          body: `<p><em>Brief: ${(brief.evidence ?? '').replace(/</g, '&lt;')}</em></p>${(brief.outline ?? []).map((o) => `<h2>${o.replace(/</g, '&lt;')}</h2><p></p>`).join('')}` },
      });
      await prisma.seoTask.update({ where: { id }, data: { draftContentId: c.id, status: 'IN_PROGRESS' } });
      return { to: `/admin/noi-dung/${c.id}/`, msg: 'Đã tạo bản nháp từ brief' };
    }
    const data: { status?: SeoTaskStatus; dueDate?: Date; assigneeId?: string | null } = {};
    if (str(fd, 'status')) data.status = str(fd, 'status') as SeoTaskStatus;
    if (str(fd, 'dueDate')) data.dueDate = new Date(`${str(fd, 'dueDate')}T00:00:00Z`);
    await prisma.seoTask.update({ where: { id }, data });
    if (data.status === 'DONE' || data.status === 'CANCELLED') {
      const t = await prisma.seoTask.findUnique({ where: { id } });
      if (t?.opportunityId) await prisma.opportunity.update({ where: { id: t.opportunityId }, data: { status: data.status === 'DONE' ? 'DONE' : 'DISMISSED' } });
    }
    return { msg: 'Đã cập nhật nhiệm vụ' };
  });
}

export async function changeDecisionAction(fd: FormData) {
  await guarded('/admin/seo/', async () => {
    const u = await requirePermission('seo.manage');
    const id = str(fd, 'id');
    await prisma.seoChange.update({ where: { id }, data: { decision: str(fd, 'decision'), decisionNote: str(fd, 'note') || null } });
    await audit(u.id, 'SEO_CHANGE_DECISION', 'SeoChange', id, { decision: str(fd, 'decision') });
    return { msg: 'Đã ghi quyết định. Muốn hoàn tác: mở nội dung → Phiên bản → Khôi phục.' };
  });
}

export async function keywordAction(fd: FormData) {
  await guarded('/admin/seo/tu-khoa/', async () => {
    const u = await requirePermission('seo.manage');
    const id = str(fd, 'id');
    if (str(fd, 'op') === 'delete') { await prisma.keyword.delete({ where: { id } }); return { msg: 'Đã xóa' }; }
    const target = str(fd, 'targetPath') ? normPath(str(fd, 'targetPath')) : null;
    const content = target ? await prisma.content.findFirst({ where: { OR: [{ livePath: target }, { path: target }] } }) : null;
    const data = { term: str(fd, 'term').toLowerCase(), cluster: str(fd, 'cluster'), intent: str(fd, 'intent') as SearchIntent, location: str(fd, 'location') || null, targetPath: target, contentId: content?.id ?? null, priority: Number(str(fd, 'priority') || 2), note: str(fd, 'note') || null };
    if (!data.term || !data.cluster) throw new DomainError('VALIDATION', 'Cần từ khóa và cụm');
    if (id) await prisma.keyword.update({ where: { id }, data }); else await prisma.keyword.create({ data });
    await audit(u.id, 'KEYWORD_SAVE', 'Keyword', id || data.term);
    return { msg: 'Đã lưu từ khóa' };
  });
}

export async function redirectAction(fd: FormData) {
  await guarded('/admin/seo/chuyen-huong/', async () => {
    const u = await requirePermission('seo.manage');
    const id = str(fd, 'id');
    if (str(fd, 'op') === 'delete') { await prisma.redirect.delete({ where: { id } }); await audit(u.id, 'REDIRECT_DELETE', 'Redirect', id); return { msg: 'Đã xóa' }; }
    const from = normPath(str(fd, 'fromPath')).toLowerCase();
    const status = Number(str(fd, 'statusCode') || 301);
    const to = status === 410 ? null : str(fd, 'toPath');
    if (status !== 410 && !to) throw new DomainError('VALIDATION', 'Cần URL đích');
    const toN = to && !/^https?:\/\//.test(to) ? normPath(to) : to;
    if (toN === from) throw new DomainError('VALIDATION', 'URL nguồn và đích trùng nhau');
    const live = await prisma.content.findUnique({ where: { livePath: from } });
    if (live && str(fd, 'match') !== 'PREFIX') throw new DomainError('VALIDATION', `URL ${from} đang có nội dung công khai “${live.title}” — gỡ nội dung trước khi chuyển hướng`);
    const data = { fromPath: from, toPath: toN, statusCode: status, match: str(fd, 'match') === 'PREFIX' ? 'PREFIX' as const : 'EXACT' as const, note: str(fd, 'note') || null };
    if (id) await prisma.redirect.update({ where: { id }, data }); else await prisma.redirect.create({ data });
    await audit(u.id, 'REDIRECT_SAVE', 'Redirect', from, data);
    return { msg: 'Đã lưu chuyển hướng (hiệu lực trong ~1 phút)' };
  });
}

export async function csvImportAction(fd: FormData) {
  await guarded('/admin/seo/du-lieu/', async () => {
    const u = await requirePermission('seo.manage');
    const file = fd.get('file');
    if (!(file instanceof File) || !file.size) throw new DomainError('VALIDATION', 'Chọn tệp CSV');
    if (file.size > 20 * 1024 * 1024) throw new DomainError('VALIDATION', 'Tệp tối đa 20MB');
    const start = str(fd, 'periodStart'), end = str(fd, 'periodEnd');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) throw new DomainError('VALIDATION', 'Khoảng thời gian không hợp lệ (đúng với kỳ đã chọn khi xuất CSV)');
    let parsed;
    try { parsed = parseGscCsv(await file.text()); } catch (e) { throw new DomainError('VALIDATION', (e as Error).message); }
    const imp = await importGscCsv(parsed.rows, start, end, file.name, u.id);
    await audit(u.id, 'SEO_CSV_IMPORT', 'DataImport', imp.id, { rows: parsed.rows.length, kind: parsed.kind });
    return { msg: `Đã nhập ${parsed.rows.length} dòng (${parsed.kind === 'query' ? 'theo truy vấn' : parsed.kind === 'page' ? 'theo trang' : 'chi tiết'}) cho kỳ ${start} → ${end}` };
  });
}

export async function demoAction(fd: FormData) {
  await guarded('/admin/seo/du-lieu/', async () => {
    const u = await requirePermission('seo.manage');
    if (env.siteEnv === 'production') throw new DomainError('FORBIDDEN', 'Không tạo dữ liệu demo trên production', 403);
    if (str(fd, 'op') === 'clear') {
      await prisma.searchMetric.deleteMany({ where: { isDemo: true } });
      await prisma.opportunity.deleteMany({ where: { isDemo: true } });
      return { msg: 'Đã xóa dữ liệu demo' };
    }
    const n = await generateDemoData();
    await audit(u.id, 'SEO_DEMO_DATA', 'SearchMetric', null, { rows: n });
    return { msg: `Đã tạo ${n} dòng dữ liệu DEMO (tách biệt báo cáo thật). Bật “Dùng dữ liệu demo” trong lịch chạy để phân tích thử.` };
  });
}
