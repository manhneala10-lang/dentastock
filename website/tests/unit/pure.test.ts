import { describe, expect, it } from 'vitest';
import { normalizeVnPhone } from '@/lib/phone';
import { slugify, normPath } from '@/lib/slug';
import { buildMap, resolveRedirect } from '@/lib/seo/redirects';
import { analyze, expectedCtr, windows } from '@/lib/seo/analysis';
import { parseGscCsv } from '@/lib/seo/csv';
import { cleanHtml } from '@/lib/sanitize';
import { vnDate, vnToUtc, addDays } from '@/lib/time';
import { checkFormToken, issueFormToken } from '@/lib/leads';
import { REDIRECTS } from '../../prisma/seed-data';
import { ROLE_PERMISSIONS } from '@/lib/permissions';
import { imageSize } from '@/lib/storage';

describe('tiện ích', () => {
  it('chuẩn hóa số điện thoại VN', () => {
    expect(normalizeVnPhone('0989 578 325')).toBe('0989578325');
    expect(normalizeVnPhone('+84 989.578.325')).toBe('0989578325');
    expect(normalizeVnPhone('84989578325')).toBe('0989578325');
    expect(normalizeVnPhone('12345')).toBeNull();
    expect(normalizeVnPhone('0189578325')).toBeNull();
  });
  it('slug tiếng Việt và đường dẫn', () => {
    expect(slugify('Niềng răng khay trong tại Thái Bình')).toBe('nieng-rang-khay-trong-tai-thai-binh');
    expect(slugify('Đức Hậu')).toBe('duc-hau');
    expect(normPath('https://nhakhoaduchau.vn/abc?x=1#y')).toBe('/abc/');
  });
  it('múi giờ Asia/Ho_Chi_Minh', () => {
    expect(vnDate(new Date('2026-11-26T18:30:00Z'))).toBe('2026-11-27');
    expect(vnToUtc('2026-11-27', '07:00').toISOString()).toBe('2026-11-27T00:00:00.000Z');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('làm sạch HTML từ CMS', () => {
    const out = cleanHtml('<h1>T</h1><p onclick="x()">A<script>alert(1)</script></p><a href="javascript:alert(1)">x</a><iframe src="https://evil.com"></iframe><img src="/a.jpg" onerror="x">');
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|evil\.com/);
    expect(out).toContain('<h2>T</h2>');
  });
  it('token biểu mẫu chặn gửi quá nhanh và token giả', () => {
    const t = issueFormToken(1_000_000);
    expect(checkFormToken(t, 1_000_500)).toBe('too-fast');
    expect(checkFormToken(t, 1_010_000)).toBe('ok');
    expect(checkFormToken('123.fake', 1_010_000)).toBe('invalid');
  });
  it('đọc kích thước ảnh PNG', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d494844520000012c000000c8', 'hex');
    expect(imageSize(png)).toEqual({ width: 300, height: 200 });
  });
});

describe('phân quyền (luồng 5 – tách quyền khách hàng)', () => {
  it('chỉ quản trị được xuất CSV; biên tập/SEO không xem dữ liệu khách hàng', () => {
    expect(ROLE_PERMISSIONS.ADMIN).toContain('crm.export');
    expect(ROLE_PERMISSIONS.RECEPTION).toContain('crm.view');
    expect(ROLE_PERMISSIONS.RECEPTION).not.toContain('crm.export');
    expect(ROLE_PERMISSIONS.EDITOR).not.toContain('crm.view');
    expect(ROLE_PERMISSIONS.SEO).not.toContain('crm.view');
    expect(ROLE_PERMISSIONS.SEO).toContain('crm.report');
    expect(ROLE_PERMISSIONS.EDITOR).not.toContain('content.publish');
  });
});

describe('chuyển hướng (luồng 7)', () => {
  const map = buildMap(REDIRECTS.map((r) => ({ from: r.from, to: r.to, status: r.status ?? 301, prefix: !!r.prefix })));
  it.each([
    ['/nang-xoang/', '/dich-vu/cay-ghep-implant/'],
    ['/nang-xoang', '/dich-vu/cay-ghep-implant/'],
    ['/rang-boc-su/cau-rang-su/', '/dich-vu/rang-su-veneer/'],
    ['/doi-ngu-bac-si/', '/bac-si/'],
    ['/tag/itero5d/', '/tin-tuc/'],
    ['/customer_cat/nieng-rang/', '/ca-dieu-tri/'],
    ['/wp-sitemap-posts-post-1.xml', '/sitemap.xml'],
  ])('%s → %s (301)', (from, to) => {
    expect(resolveRedirect(map, from)).toEqual({ to, status: 301 });
  });
  it('trang bảo hành chứa dữ liệu cá nhân → 410', () => {
    expect(resolveRedirect(map, '/verifi/thong-tin-bao-hanh-khach-hang-nguyen-kha/')).toEqual({ to: null, status: 410 });
  });
  it('URL bài viết giữ nguyên không bị chuyển hướng', () => {
    expect(resolveRedirect(map, '/huong-dan-su-dung-may-tam-nuoc/')).toBeNull();
  });
  it('không có vòng lặp, đích không trỏ về quy tắc khác 2 lần', () => {
    for (const r of REDIRECTS) if (r.to) expect(resolveRedirect(map, r.to)).toBeNull();
  });
  it('chặn vòng lặp vô hạn', () => {
    const loop = buildMap([{ from: '/a/', to: '/b/', status: 301, prefix: false }, { from: '/b/', to: '/a/', status: 301, prefix: false }]);
    expect(resolveRedirect(loop, '/a/')).not.toBeNull();
  });
});

describe('phân tích SEO', () => {
  const latest = '2026-11-24';
  const w = windows(latest);
  it('cửa sổ 7/28 ngày và kỳ trước', () => {
    expect(w.cur7).toEqual({ start: '2026-11-18', end: '2026-11-24' });
    expect(w.prev28.end).toBe('2026-10-27');
  });
  it('phát hiện CTR thấp, thiếu nội dung, giảm hiệu suất, trùng ý định', () => {
    const cur28 = [
      { query: 'trồng răng implant giá', page: '/dich-vu/cay-ghep-implant/', clicks: 2, impressions: 900, avgPosition: 4 },
      { query: 'niềng răng cho người lớn tuổi', page: '/', clicks: 0, impressions: 120, avgPosition: 31 },
      { query: 'nhổ răng khôn', page: '/a/', clicks: 5, impressions: 80, avgPosition: 8 },
      { query: 'nhổ răng khôn', page: '/b/', clicks: 4, impressions: 70, avgPosition: 9 },
    ];
    const prev28 = [{ query: 'x', page: '/bai-cu/', clicks: 50, impressions: 800, avgPosition: 5 }];
    const out = analyze({ latest, cur28, prev28, cur7: [], prev7: [], keywords: [], contents: [{ path: '/dich-vu/cay-ghep-implant/', title: 'Cấy ghép Implant', focusKeyword: null, liveAt: new Date(), type: 'SERVICE' }] });
    const types = out.map((o) => o.type);
    expect(types).toContain('LOW_CTR');
    expect(types).toContain('CONTENT_GAP');
    expect(types).toContain('DECLINING');
    expect(types).toContain('CANNIBALIZATION');
    const low = out.find((o) => o.type === 'LOW_CTR')!;
    expect(low.page).toBe('/dich-vu/cay-ghep-implant/');
    expect(low.reason).toMatch(/vị trí trung bình/);
    expect(new Set(out.map((o) => o.fingerprint)).size).toBe(out.length);
  });
  it('CTR kỳ vọng giảm dần theo vị trí', () => {
    expect(expectedCtr(1)).toBeGreaterThan(expectedCtr(5));
    expect(expectedCtr(5)).toBeGreaterThan(expectedCtr(20));
  });
  it('đọc CSV Search Console tiếng Việt', () => {
    const csv = '﻿Truy vấn hàng đầu,Số lượt nhấp,Số lần hiển thị,CTR,Vị trí\n"niềng răng thái bình",12,340,"3,53%","7,4"\nnha khoa đức hậu,50,120,41.6%,1.2\n';
    const r = parseGscCsv(csv);
    expect(r.kind).toBe('query');
    expect(r.rows[0]).toMatchObject({ query: 'niềng răng thái bình', clicks: 12, impressions: 340, avgPosition: 7.4 });
  });
});
