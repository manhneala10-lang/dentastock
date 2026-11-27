import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { approveAndPublish, getLiveByPath, listLive, medicalApprove, publishDue, rejectContent, restoreRevision, saveContent, submitForReview } from '@/lib/content';
import { makeUser, resetDb } from '../helpers';

beforeEach(resetDb);

describe('Luồng 2: biên tập tạo bài → duyệt → xuất bản đúng lịch', () => {
  it('đi hết quy trình với kiểm duyệt chuyên môn và hẹn giờ', async () => {
    const editor = await makeUser('EDITOR');
    const doctor = await makeUser('DOCTOR');
    const admin = await makeUser('ADMIN');
    const c = await saveContent(editor, { type: 'POST', title: 'Chăm sóc sau nhổ răng khôn', body: '<p>Nội dung <script>x</script></p>', focusKeyword: 'chăm sóc sau nhổ răng khôn' });
    expect(c.body).not.toContain('script');
    expect(c.path).toBe('/cham-soc-sau-nho-rang-khon/');

    await expect(approveAndPublish(editor, c.id)).rejects.toMatchObject({ status: 403 }); // biên tập không tự xuất bản
    await submitForReview(editor, c.id);
    await expect(approveAndPublish(admin, c.id)).rejects.toMatchObject({ code: 'MEDICAL_REVIEW_REQUIRED' });
    await expect(medicalApprove(editor, c.id)).rejects.toMatchObject({ status: 403 });
    await medicalApprove(doctor, c.id);

    const at = new Date(Date.now() + 3600_000);
    const s = await approveAndPublish(admin, c.id, at);
    expect(s.status).toBe('SCHEDULED');
    expect(await getLiveByPath('/cham-soc-sau-nho-rang-khon/')).toBeNull();
    expect(await publishDue(new Date(at.getTime() - 60_000))).toBe(0);
    expect(await publishDue(new Date(at.getTime() + 1000))).toBe(1);
    expect(await publishDue(new Date(at.getTime() + 2000))).toBe(0); // idempotent
    const live = await getLiveByPath('/cham-soc-sau-nho-rang-khon/');
    expect(live?.title).toBe('Chăm sóc sau nhổ răng khôn');
    expect(await prisma.seoChange.count({ where: { contentId: c.id } })).toBe(1);
    expect(await prisma.seoCheckpoint.count()).toBe(3);
  });

  it('sửa bài đang công khai không đổi bản công khai cho đến khi duyệt lại; đổi slug tạo 301', async () => {
    const admin = await makeUser('ADMIN');
    const c = await saveContent(admin, { type: 'PAGE', title: 'Chính sách A', body: '<p>v1</p>', requiresMedicalReview: false });
    await approveAndPublish(admin, c.id);
    await saveContent(admin, { id: c.id, type: 'PAGE', title: 'Chính sách A', slug: 'chinh-sach-moi', body: '<p>v2</p>', requiresMedicalReview: false });
    expect((await getLiveByPath('/chinh-sach-a/'))?.body).toBe('<p>v1</p>');
    await approveAndPublish(admin, c.id);
    expect(await getLiveByPath('/chinh-sach-a/')).toBeNull();
    expect((await getLiveByPath('/chinh-sach-moi/'))?.body).toBe('<p>v2</p>');
    expect(await prisma.redirect.findUnique({ where: { fromPath: '/chinh-sach-a/' } })).toMatchObject({ toPath: '/chinh-sach-moi/', statusCode: 301 });
    // Khôi phục phiên bản 1 → bản nháp cần duyệt lại
    const r = await restoreRevision(admin, c.id, 1);
    expect(r.status).toBe('DRAFT');
    expect(r.body).toBe('<p>v1</p>');
    expect((await getLiveByPath('/chinh-sach-moi/'))?.body).toBe('<p>v2</p>');
  });

  it('chặn công khai ca điều trị chưa có đồng ý của khách; trả lại bản nháp', async () => {
    const admin = await makeUser('ADMIN');
    const c = await saveContent(admin, { type: 'CASE', title: 'Ca niềng răng', data: { consent: false } });
    await medicalApprove(admin, c.id);
    await expect(approveAndPublish(admin, c.id)).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    await submitForReview(admin, c.id).catch(() => {});
    await prisma.content.update({ where: { id: c.id }, data: { status: 'IN_REVIEW' } });
    expect((await rejectContent(admin, c.id, 'Thiếu ảnh')).status).toBe('DRAFT');
    expect(await listLive('CASE')).toHaveLength(0);
  });

  it('không cho trùng đường dẫn', async () => {
    const admin = await makeUser('ADMIN');
    await saveContent(admin, { type: 'POST', title: 'Bài một', slug: 'bai' });
    await expect(saveContent(admin, { type: 'POST', title: 'Bài hai', slug: 'bai' })).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(saveContent(admin, { type: 'POST', title: 'Dịch vụ', slug: 'dich-vu' })).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});
