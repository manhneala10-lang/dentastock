/* Khởi tạo dữ liệu: idempotent, chạy lại an toàn. `npm run db:seed` */
import { PrismaClient, type ContentType, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { snapshotOf, pathFor } from '../src/lib/content';
import { cleanHtml } from '../src/lib/sanitize';
import { SETTING_DEFAULTS } from '../src/lib/settings-defaults';
import { CASES, DEMO_USERS, DOCTOR, KEYWORDS, PRICE_ITEMS, REDIRECTS, SERVICES } from './seed-data';

const prisma = new PrismaClient();

export async function upsertLive(p: {
  type: ContentType; slug: string; title: string; excerpt?: string; body: string; image?: string; imageAlt?: string; data?: Record<string, unknown>;
  menuPriority?: number; sortOrder?: number; authorId?: string | null; source: string; live?: boolean; requiresMedicalReview?: boolean;
}) {
  const path = pathFor(p.type, p.slug);
  const existing = await prisma.content.findUnique({ where: { path } });
  if (existing) return existing; // không ghi đè chỉnh sửa của biên tập viên
  const c = await prisma.content.create({
    data: {
      type: p.type, slug: p.slug, path, title: p.title, excerpt: p.excerpt ?? null, body: cleanHtml(p.body),
      data: (p.data ?? {}) as Prisma.InputJsonValue, featuredImage: p.image ?? null, featuredAlt: p.imageAlt ?? p.title,
      menuPriority: p.menuPriority ?? null, sortOrder: p.sortOrder ?? 0, authorId: p.authorId ?? null, source: p.source,
      requiresMedicalReview: p.requiresMedicalReview ?? true, status: 'DRAFT',
    },
  });
  if (p.live === false) return c;
  const now = new Date();
  return prisma.content.update({
    where: { id: c.id },
    data: { status: 'PUBLISHED', live: snapshotOf(c) as unknown as Prisma.InputJsonValue, livePath: path, liveAt: now, publishedAt: now },
  });
}

async function main() {
  const isProd = process.env.SITE_ENV === 'production';
  // 1) Người dùng mẫu — chỉ môi trường dev/staging
  if (!isProd) {
    const hash = await bcrypt.hash(process.env.SEED_PASSWORD || 'Demo@123', 10);
    for (const u of DEMO_USERS) {
      await prisma.user.upsert({ where: { email: u.email }, create: { ...u, passwordHash: hash }, update: {} });
    }
  } else if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await prisma.user.upsert({
      where: { email: process.env.ADMIN_EMAIL.toLowerCase() },
      create: { email: process.env.ADMIN_EMAIL.toLowerCase(), fullName: 'Quản trị viên', role: 'ADMIN', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) },
      update: {},
    });
  }

  // 2) Cấu hình mặc định = thiết kế 3D
  for (const [key, def] of Object.entries(SETTING_DEFAULTS)) {
    const v = def.value as unknown as Prisma.InputJsonValue;
    const row = await prisma.setting.findUnique({ where: { key } });
    if (!row) {
      await prisma.setting.create({ data: { key, draft: v, published: v, publishedAt: new Date() } });
      await prisma.settingRevision.create({ data: { key, version: 1, value: v, note: 'Mặc định theo thiết kế 3D' } });
    }
  }

  // 3) Tác giả / người duyệt chuyên môn
  const org = await prisma.author.upsert({ where: { id: 'author-org' }, create: { id: 'author-org', name: 'Nha khoa Đức Hậu', title: 'Ban biên tập' }, update: {} });
  const doctorAuthor = await prisma.author.upsert({
    where: { id: 'author-bui-duc-hau' },
    create: { id: 'author-bui-duc-hau', name: 'BS.CK I Bùi Đức Hậu', title: 'Giám đốc chuyên môn', avatarUrl: DOCTOR.image },
    update: {},
  });

  // 4) Dịch vụ, bác sĩ, ca điều trị (ca điều trị để NHÁP cho đến khi ghi nhận đồng ý của khách hàng)
  for (const s of SERVICES) {
    await upsertLive({
      type: 'SERVICE', slug: s.slug, title: s.title, excerpt: s.excerpt, body: s.body, image: s.image, menuPriority: s.menuPriority,
      data: { group: s.group, highlights: s.highlights, faqs: [], inNav: s.menuPriority <= 4 }, authorId: org.id, source: 'seed',
    });
  }
  const doc = await upsertLive({
    type: 'DOCTOR', slug: DOCTOR.slug, title: DOCTOR.title, excerpt: DOCTOR.excerpt, body: DOCTOR.body, image: DOCTOR.image, data: DOCTOR.data, source: 'seed', requiresMedicalReview: false,
  });
  await prisma.author.update({ where: { id: doctorAuthor.id }, data: { doctorId: doc.id } }).catch(() => {});
  for (const [i, c] of CASES.entries()) {
    await upsertLive({
      type: 'CASE', slug: c.slug, title: c.title, body: '<p>Mô tả ca điều trị (cần bác sĩ bổ sung và duyệt).</p>', image: c.image, sortOrder: i,
      data: { service: c.service, images: [{ src: c.image, alt: c.title }], consent: false, consentNote: 'Chưa ghi nhận văn bản đồng ý' }, source: 'seed', live: false,
    });
  }

  // Đăng ký ảnh gốc của trang chủ vào thư viện media
  const fs = await import('fs');
  const dir = 'public/images/home';
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      const url = `/images/home/${f}`;
      if (await prisma.media.findFirst({ where: { url } })) continue;
      await prisma.media.create({ data: { url, filename: f, mimeType: 'image/jpeg', alt: f.replace(/\.\w+$/, '').replace(/-/g, ' '), usageRights: 'Ảnh từ website nhakhoaduchau.vn – XÁC NHẬN quyền sử dụng/đồng ý của khách hàng' } });
    }
  }

  // 5) Bảng giá (chưa có giá – chờ xác nhận)
  if ((await prisma.priceItem.count()) === 0) {
    await prisma.priceItem.createMany({ data: PRICE_ITEMS.map((p, i) => ({ ...p, sortOrder: i, verified: false })) });
  }

  // 6) Chuyển hướng
  for (const r of REDIRECTS) {
    await prisma.redirect.upsert({
      where: { fromPath: r.from },
      create: { fromPath: r.from, toPath: r.to, statusCode: r.status ?? 301, match: r.prefix ? 'PREFIX' : 'EXACT', note: r.note },
      update: { toPath: r.to, statusCode: r.status ?? 301, match: r.prefix ? 'PREFIX' : 'EXACT', note: r.note },
    });
  }

  // Không để chuyển hướng che nội dung đang công khai
  const live = await prisma.content.findMany({ where: { livePath: { not: null } }, select: { livePath: true } });
  await prisma.redirect.deleteMany({ where: { fromPath: { in: live.map((l) => l.livePath!) }, match: 'EXACT' } });

  // 7) Từ khóa
  for (const k of KEYWORDS) {
    const content = await prisma.content.findUnique({ where: { path: k.target } });
    await prisma.keyword.upsert({
      where: { term: k.term },
      create: { term: k.term, cluster: k.cluster, intent: k.intent, location: /thái bình/.test(k.term) ? 'Thái Bình' : null, targetPath: k.target, contentId: content?.id, priority: k.priority },
      update: {},
    });
  }
  console.log('Seed xong:', { users: await prisma.user.count(), contents: await prisma.content.count(), redirects: await prisma.redirect.count(), keywords: await prisma.keyword.count() });
  void pathFor;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
