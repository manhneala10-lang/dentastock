import { beforeEach, describe, expect, it } from 'vitest';
import { getSettingUncached, publishSetting, resetDraftToDefault, restoreSetting, saveDraft } from '@/lib/settings';
import { DEFAULT_HOMEPAGE } from '@/lib/settings-defaults';
import { makeUser, resetDb } from '../helpers';

beforeEach(resetDb);

describe('Luồng 3: admin đổi ảnh & nội dung trang chủ → xem trước → xuất bản → khôi phục', () => {
  it('bản nháp tách khỏi bản công khai, có phiên bản và khôi phục', async () => {
    const u = await makeUser('ADMIN');
    expect((await getSettingUncached('homepage')).hero.title).toBe(DEFAULT_HOMEPAGE.hero.title); // mặc định = thiết kế 3D
    await publishSetting('homepage', u.id, 'v1 mặc định');
    const draft = structuredClone(DEFAULT_HOMEPAGE);
    draft.hero.title = 'Nụ cười khỏe';
    draft.hero.image = { src: '/uploads/2026-11/moi.jpg', alt: 'Ảnh mới' };
    draft.stats.visible = false;
    await saveDraft('homepage', draft, u.id);
    expect((await getSettingUncached('homepage', 'draft')).hero.title).toBe('Nụ cười khỏe'); // xem trước
    expect((await getSettingUncached('homepage', 'published')).hero.title).toBe('Chăm sóc nụ cười'); // công khai chưa đổi
    const v2 = await publishSetting('homepage', u.id, 'Đổi hero');
    expect(v2).toBe(2);
    const pub = await getSettingUncached('homepage');
    expect(pub.hero.image.src).toBe('/uploads/2026-11/moi.jpg');
    expect(pub.stats.visible).toBe(false);
    const v3 = await restoreSetting('homepage', 1, u.id);
    expect(v3).toBe(3);
    expect((await getSettingUncached('homepage')).hero.title).toBe('Chăm sóc nụ cười');
    await resetDraftToDefault('homepage', u.id);
  });
  it('từ chối dữ liệu sai cấu trúc', async () => {
    const u = await makeUser('ADMIN');
    await expect(saveDraft('homepage', { order: ['hacker'] }, u.id)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(saveDraft('site', { hotline: 'abc' }, u.id)).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});
