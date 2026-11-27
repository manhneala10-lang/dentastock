/**
 * Di chuyển nội dung từ WordPress đang chạy (REST API công khai) sang CSDL mới.
 *   npm run import:wp -- --source=https://nhakhoaduchau.vn --cache=.cache/wp [--limit=50] [--report=docs/migration]
 * - Giữ nguyên URL bài viết (/<slug>/). Slug có emoji/ký tự mã hóa → slug ASCII mới + 301 từ URL cũ.
 * - Liên kết nội bộ trong nội dung chuyển sang đường dẫn tương đối và áp dụng bảng chuyển hướng.
 * - Ảnh giữ URL gốc https://nhakhoaduchau.vn/wp-content/uploads/... (xem LEGACY_MEDIA_ORIGIN khi đổi DNS).
 * - Chạy lại an toàn: bản ghi đã nhập (source=wordpress:<id>) mà biên tập viên đã sửa sẽ không bị ghi đè.
 * - Nội dung nhập về được đánh dấu "chưa duyệt chuyên môn" để bác sĩ rà soát.
 */
import fs from 'fs';
import path from 'path';
import { PrismaClient, type Prisma } from '@prisma/client';
import { cleanHtml, plainText } from '../src/lib/sanitize';
import { slugify } from '../src/lib/slug';
import { snapshotOf } from '../src/lib/content';
import { buildMap, resolveRedirect, normalizeIncoming } from '../src/lib/seo/redirects';
import { REDIRECTS } from '../prisma/seed-data';

const prisma = new PrismaClient();
const arg = (k: string, d = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const SOURCE = arg('source', 'https://nhakhoaduchau.vn').replace(/\/$/, '');
const CACHE = arg('cache', '.cache/wp');
const LIMIT = Number(arg('limit', '0'));
const REPORT = arg('report', 'docs/migration');
const HOST = new URL(SOURCE).host;

interface WpPost {
  id: number; date: string; modified: string; slug: string; link: string; title: { rendered: string }; excerpt: { rendered: string };
  content: { rendered: string }; categories: number[]; tags: number[]; featured_media: number;
}
interface WpCat { id: number; slug: string; name: string; description: string; parent: number; count: number; link: string }
interface WpMedia { id: number; source_url: string; alt_text: string }

async function getJson<T>(url: string, cacheName: string): Promise<{ data: T; totalPages: number }> {
  const file = path.join(CACHE, cacheName);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'site-migration/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const out = { data: (await res.json()) as T, totalPages: Number(res.headers.get('x-wp-totalpages') ?? 1) };
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(out));
      return out;
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  throw new Error('unreachable');
}

async function all<T>(endpoint: string, fields: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page++) {
    const { data, totalPages } = await getJson<T[]>(`${SOURCE}/wp-json/wp/v2/${endpoint}?per_page=100&page=${page}&_fields=${fields}`, `${endpoint}-${page}.json`);
    out.push(...data);
    if (page >= totalPages) break;
  }
  return out;
}

const decode = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

/** Tiêu đề viết HOA toàn bộ → dạng câu cho dễ đọc (giữ nguyên nếu có chữ thường) */
function tidyTitle(t: string) {
  const s = decode(t).replace(/\s+/g, ' ').trim();
  if (s === s.toUpperCase() && /[A-ZĐÀ-Ỹ]/.test(s)) {
    const lower = s.toLocaleLowerCase('vi');
    return lower.charAt(0).toLocaleUpperCase('vi') + lower.slice(1);
  }
  return s;
}

/** WP lưu giờ địa phương (UTC+7) không kèm múi giờ */
const wpDate = (s: string) => new Date(`${s}+07:00`);

async function main() {
  if (process.argv.includes('--if-empty') && (await prisma.content.count({ where: { source: { startsWith: 'wordpress:' } } })) > 0) {
    console.log('Đã có dữ liệu WordPress — bỏ qua nhập (chạy lại không cần --if-empty để cập nhật)');
    return;
  }
  console.log(`Nguồn: ${SOURCE}`);
  const [posts, pages, cats, tags] = await Promise.all([
    all<WpPost>('posts', 'id,date,modified,slug,link,title,excerpt,content,categories,tags,featured_media'),
    all<WpPost>('pages', 'id,date,modified,slug,link,title,excerpt,content,featured_media'),
    all<WpCat>('categories', 'id,slug,name,description,parent,count,link'),
    all<{ id: number; name: string }>('tags', 'id,name'),
  ]);
  const mediaIds = [...new Set([...posts, ...pages].map((p) => p.featured_media).filter(Boolean))];
  const media = new Map<number, WpMedia>();
  for (let i = 0; i < mediaIds.length; i += 100) {
    const chunk = mediaIds.slice(i, i + 100);
    const { data } = await getJson<WpMedia[]>(`${SOURCE}/wp-json/wp/v2/media?per_page=100&include=${chunk.join(',')}&_fields=id,source_url,alt_text`, `media-${i / 100 + 1}.json`);
    for (const m of data) media.set(m.id, m);
  }
  console.log(`Đọc: ${posts.length} bài, ${pages.length} trang, ${cats.length} danh mục, ${media.size} ảnh đại diện`);

  // Danh mục
  const catMap = new Map<number, string>();
  for (const c of cats) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, name: tidyTitle(c.name), description: plainText(c.description) || null, sortOrder: -c.count },
      update: {},
    });
    catMap.set(c.id, row.id);
  }
  const tagName = new Map(tags.map((t) => [t.id, decode(t.name)]));

  // Bản đồ URL cũ → mới
  const urlMap: { old: string; new: string; status: number; kind: string }[] = [];
  const slugMap = new Map<string, string>(); // đường dẫn cũ (đã giải mã) → mới
  const pickSlug = (wpSlug: string) => {
    let decoded = wpSlug;
    try {
      decoded = decodeURIComponent(wpSlug);
    } catch {}
    return /^[a-z0-9-]+$/.test(decoded) ? decoded : slugify(decoded) || `bai-viet-${Date.now()}`;
  };
  for (const p of posts) {
    const s = pickSlug(p.slug);
    slugMap.set(normalizeIncoming(`/${p.slug}/`), `/${s}/`);
  }
  const redirectMap = buildMap(REDIRECTS.map((r) => ({ from: r.from, to: r.to, status: r.status ?? 301, prefix: !!r.prefix })));
  const rewriteLink = (href: string): string => {
    let u: URL;
    try {
      u = new URL(href, SOURCE);
    } catch {
      return href;
    }
    if (u.host !== HOST && u.host !== `www.${HOST}`) return href;
    if (u.pathname.startsWith('/wp-content/')) return `${SOURCE}${u.pathname}`; // ảnh: giữ URL tuyệt đối
    const p = normalizeIncoming(u.pathname);
    const mapped = slugMap.get(p) ?? (resolveRedirect(redirectMap, p)?.to || p);
    return mapped + (u.hash || '');
  };
  const rewriteBody = (html: string) =>
    cleanHtml(
      html
        .replace(/\s(href)="([^"]+)"/g, (_, a, v) => ` ${a}="${rewriteLink(decode(v))}"`)
        .replace(/https?:\/\/(www\.)?nhakhoaduchau\.vn\/wp-content\//g, `${SOURCE}/wp-content/`)
        .replace(/\[\/?[a-z_]+[^\]]*\]/g, ''), // bỏ shortcode còn sót
    );

  let created = 0, updated = 0, skipped = 0;
  const list = LIMIT ? posts.slice(0, LIMIT) : posts;
  for (const p of list) {
    const slug = pickSlug(p.slug);
    const newPath = `/${slug}/`;
    const oldPath = normalizeIncoming(`/${p.slug}/`);
    const source = `wordpress:${p.id}`;
    const m = media.get(p.featured_media);
    const mainCat = p.categories.map((id) => cats.find((c) => c.id === id)).filter(Boolean).sort((a, b) => (a!.count < b!.count ? -1 : 1))[0];
    const title = tidyTitle(p.title.rendered);
    const fields = {
      type: 'POST' as const,
      slug,
      path: newPath,
      title,
      excerpt: plainText(decode(p.excerpt.rendered), 260) || plainText(p.content.rendered, 220),
      body: rewriteBody(p.content.rendered),
      data: { tags: p.tags.map((t) => tagName.get(t)).filter(Boolean), wpCategories: p.categories } as Prisma.InputJsonValue,
      featuredImage: m?.source_url ?? null,
      featuredAlt: m?.alt_text || title,
      categoryId: mainCat ? catMap.get(mainCat.id) ?? null : null,
      authorId: 'author-org',
      requiresMedicalReview: true,
      source,
    };
    const existing = await prisma.content.findFirst({ where: { source } });
    if (existing?.updatedById) {
      skipped++; // biên tập viên đã sửa → không ghi đè
    } else {
      const c = existing
        ? await prisma.content.update({ where: { id: existing.id }, data: fields })
        : await prisma.content.create({ data: { ...fields, status: 'DRAFT', publishedAt: wpDate(p.date) } });
      await prisma.content.update({
        where: { id: c.id },
        data: { status: 'PUBLISHED', live: snapshotOf(c) as unknown as Prisma.InputJsonValue, livePath: c.path, liveAt: wpDate(p.modified), publishedAt: wpDate(p.date) },
      });
      if (existing) {
        updated++;
      } else {
        created++;
      }
    }
    if (oldPath !== newPath) {
      await prisma.redirect.upsert({ where: { fromPath: oldPath }, create: { fromPath: oldPath, toPath: newPath, note: 'Slug WordPress có ký tự đặc biệt' }, update: { toPath: newPath } });
      urlMap.push({ old: `/${p.slug}/`, new: newPath, status: 301, kind: 'post (đổi slug)' });
    } else urlMap.push({ old: newPath, new: newPath, status: 200, kind: 'post (giữ nguyên)' });
  }

  // Trang chính sách có nội dung thực của phòng khám
  const KEEP_PAGES: Record<string, string> = {
    'chinh-sach-bao-mat-thong-tin': '/chinh-sach-bao-mat-thong-tin/',
    'chinh-sach-thanh-toan': '/chinh-sach-thanh-toan/',
    'chinh-sach-bao-hanh': '/chinh-sach-bao-hanh/',
    'gioi-thieu': '/gioi-thieu/',
  };
  for (const pg of pages) {
    const target = KEEP_PAGES[pg.slug];
    if (!target) continue;
    const source = `wordpress-page:${pg.id}`;
    const existing = await prisma.content.findFirst({ where: { OR: [{ source }, { path: target }] } });
    if (existing?.updatedById) continue;
    const fields = {
      type: 'PAGE' as const, slug: pg.slug, path: target, title: tidyTitle(pg.title.rendered), body: rewriteBody(pg.content.rendered),
      excerpt: plainText(pg.content.rendered, 200), requiresMedicalReview: false, source, data: { template: 'policy' } as Prisma.InputJsonValue,
    };
    const c = existing ? await prisma.content.update({ where: { id: existing.id }, data: fields }) : await prisma.content.create({ data: { ...fields, status: 'DRAFT' } });
    await prisma.content.update({
      where: { id: c.id },
      data: { status: 'PUBLISHED', live: snapshotOf(c) as unknown as Prisma.InputJsonValue, livePath: c.path, liveAt: wpDate(pg.modified), publishedAt: wpDate(pg.date) },
    });
    urlMap.push({ old: target, new: target, status: 200, kind: 'page' });
  }

  // Liên kết nội bộ cho dịch vụ: gợi ý bài liên quan theo từ khóa tiêu đề
  const svcKeys: Record<string, RegExp> = {
    '/dich-vu/chinh-nha/': /niềng|chỉnh nha|mắc cài|invisalign|khay trong/i,
    '/dich-vu/cay-ghep-implant/': /implant|ghép xương|nâng xoang|mất răng/i,
    '/dich-vu/rang-su-veneer/': /sứ|veneer|mặt dán/i,
    '/dich-vu/nho-rang-khon/': /răng khôn|số 8/i,
  };
  for (const [svcPath, re] of Object.entries(svcKeys)) {
    const svc = await prisma.content.findUnique({ where: { path: svcPath } });
    if (!svc || svc.updatedById || svc.relatedIds.length) continue;
    const rel = await prisma.content.findMany({ where: { type: 'POST', livePath: { not: null } }, orderBy: { publishedAt: 'desc' }, select: { id: true, title: true }, take: 400 });
    const ids = rel.filter((r) => re.test(r.title)).slice(0, 6).map((r) => r.id);
    const u = await prisma.content.update({ where: { id: svc.id }, data: { relatedIds: ids } });
    await prisma.content.update({ where: { id: u.id }, data: { live: snapshotOf(u) as unknown as Prisma.InputJsonValue } });
  }

  // Không để chuyển hướng che nội dung đang công khai
  const livePaths = (await prisma.content.findMany({ where: { livePath: { not: null } }, select: { livePath: true } })).map((l) => l.livePath!);
  const removed = await prisma.redirect.deleteMany({ where: { fromPath: { in: livePaths }, match: 'EXACT' } });
  if (removed.count) console.log(`Bỏ ${removed.count} chuyển hướng trùng URL nội dung đang công khai`);

  // Báo cáo
  for (const r of REDIRECTS) urlMap.push({ old: r.from + (r.prefix ? '*' : ''), new: r.to ?? '(410 Gone)', status: r.status ?? 301, kind: r.note });
  fs.mkdirSync(REPORT, { recursive: true });
  const csv = ['old_url,new_url,status,note', ...urlMap.map((r) => [r.old, r.new, r.status, r.kind].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))].join('\n');
  fs.writeFileSync(path.join(REPORT, 'url-map.csv'), csv);
  console.log(`Bài viết: tạo ${created}, cập nhật ${updated}, bỏ qua (đã sửa) ${skipped}. Bảng URL: ${REPORT}/url-map.csv (${urlMap.length} dòng)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
