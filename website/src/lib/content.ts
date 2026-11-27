import { Prisma, type Content, type ContentType } from '@prisma/client';
import { z } from 'zod';
import { prisma, type Tx } from './db';
import { audit } from './audit';
import { DomainError } from './errors';
import { cleanHtml, plainText } from './sanitize';
import { normPath, slugify } from './slug';
import { assertCan, can, type SessionUser } from './auth';
import { recordSeoChange } from './seo/changes';

/* ───────────── Đường dẫn theo loại nội dung ───────────── */
export const TYPE_LABEL: Record<ContentType, string> = {
  PAGE: 'Trang',
  POST: 'Bài viết',
  SERVICE: 'Dịch vụ',
  DOCTOR: 'Bác sĩ',
  CASE: 'Ca điều trị',
  FAQ: 'Hỏi đáp',
};
export const STATUS_LABEL = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  SCHEDULED: 'Đã hẹn giờ',
  PUBLISHED: 'Đã xuất bản',
  ARCHIVED: 'Lưu trữ',
} as const;

export function pathFor(type: ContentType, slug: string): string {
  switch (type) {
    case 'SERVICE':
      return `/dich-vu/${slug}/`;
    case 'DOCTOR':
      return `/bac-si/${slug}/`;
    case 'CASE':
      return `/ca-dieu-tri/${slug}/`;
    case 'FAQ':
      return `/hoi-dap-chuyen-gia/${slug}/`;
    default:
      return `/${slug}/`; // POST & PAGE giữ cấu trúc gốc của WordPress
  }
}

/** Các đường dẫn do ứng dụng sở hữu, không cho nội dung chiếm */
export const RESERVED_PATHS = ['/admin/', '/api/', '/dich-vu/', '/bac-si/', '/ca-dieu-tri/', '/tin-tuc/', '/cong-nghe/', '/bang-gia/', '/lien-he/', '/dat-lich-kham/', '/kiem-tra-bao-hanh/', '/gioi-thieu/', '/hoi-dap-chuyen-gia/', '/preview/', '/sitemap.xml/', '/robots.txt/'];

/* ───────────── Dữ liệu riêng theo loại ───────────── */
const imgSchema = z.object({ src: z.string(), alt: z.string().default('') });
export const DATA_SCHEMAS: Record<ContentType, z.ZodTypeAny> = {
  POST: z.object({ tags: z.array(z.string()).default([]) }).passthrough(),
  PAGE: z.object({ template: z.enum(['default', 'policy']).default('default') }).passthrough(),
  SERVICE: z
    .object({
      group: z.string().default(''),
      highlights: z.array(z.string()).default([]),
      faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
      priceGroup: z.string().default(''),
      inNav: z.boolean().default(false),
    })
    .passthrough(),
  DOCTOR: z
    .object({
      degree: z.string().default(''),
      position: z.string().default(''),
      specialties: z.array(z.string()).default([]),
      certificates: z.array(imgSchema).default([]),
    })
    .passthrough(),
  CASE: z
    .object({
      service: z.string().default(''),
      images: z.array(imgSchema).default([]),
      videoUrl: z.string().default(''),
      /** Bắt buộc có đồng ý bằng văn bản của khách hàng trước khi công khai hình ảnh */
      consent: z.boolean().default(false),
      consentNote: z.string().default(''),
    })
    .passthrough(),
  FAQ: z.object({ service: z.string().default('') }).passthrough(),
};

/* ───────────── Ảnh chụp bản công khai ───────────── */
const SNAPSHOT_FIELDS = [
  'type', 'path', 'slug', 'title', 'excerpt', 'body', 'data', 'featuredImage', 'featuredAlt', 'categoryId', 'authorId',
  'medicalReviewerId', 'medicalReviewedAt', 'references', 'seoTitle', 'metaDescription', 'canonical', 'ogImage', 'noindex',
  'focusKeyword', 'relatedIds', 'sortOrder', 'menuPriority', 'requiresMedicalReview',
] as const;
export type LiveSnapshot = Pick<Content, (typeof SNAPSHOT_FIELDS)[number]>;

export function snapshotOf(c: Content): LiveSnapshot {
  const s: Record<string, unknown> = {};
  for (const f of SNAPSHOT_FIELDS) s[f] = c[f];
  return s as LiveSnapshot;
}
/** Trường ảnh hưởng nội dung chuyên môn — thay đổi sẽ hủy kết quả duyệt chuyên môn. */
const MEDICAL_FIELDS = ['title', 'excerpt', 'body', 'data', 'references'] as const;

/* ───────────── Đầu vào biểu mẫu ───────────── */
export const contentInputSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['PAGE', 'POST', 'SERVICE', 'DOCTOR', 'CASE', 'FAQ']),
  title: z.string().trim().min(3, 'Tiêu đề tối thiểu 3 ký tự').max(200),
  slug: z.string().trim().max(120).optional().default(''),
  excerpt: z.string().max(600).optional().default(''),
  body: z.string().max(400_000).optional().default(''),
  data: z.record(z.unknown()).optional().default({}),
  featuredImage: z.string().max(500).optional().default(''),
  featuredAlt: z.string().max(200).optional().default(''),
  categoryId: z.string().optional().default(''),
  authorId: z.string().optional().default(''),
  medicalReviewerId: z.string().optional().default(''),
  requiresMedicalReview: z.boolean().optional().default(true),
  references: z.array(z.object({ title: z.string().max(300), url: z.string().url().max(500) })).max(30).optional().default([]),
  seoTitle: z.string().max(70, 'Title SEO tối đa 70 ký tự').optional().default(''),
  metaDescription: z.string().max(170, 'Meta description tối đa 170 ký tự').optional().default(''),
  canonical: z.string().max(500).optional().default(''),
  ogImage: z.string().max(500).optional().default(''),
  noindex: z.boolean().optional().default(false),
  focusKeyword: z.string().max(120).optional().default(''),
  relatedIds: z.array(z.string()).max(12).optional().default([]),
  sortOrder: z.number().int().optional().default(0),
  menuPriority: z.number().int().nullable().optional().default(null),
});
export type ContentInput = z.input<typeof contentInputSchema>;

const nul = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);

async function nextVersion(tx: Tx, contentId: string) {
  const last = await tx.contentRevision.findFirst({ where: { contentId }, orderBy: { version: 'desc' }, select: { version: true } });
  return (last?.version ?? 0) + 1;
}
async function addRevision(tx: Tx, c: Content, userId: string | null, note: string) {
  await tx.contentRevision.create({
    data: { contentId: c.id, version: await nextVersion(tx, c.id), snapshot: { ...snapshotOf(c), status: c.status } as unknown as Prisma.InputJsonValue, note, userId },
  });
}

/** Tạo/sửa bản làm việc. Bản đang công khai (live) KHÔNG đổi cho tới khi xuất bản lại. */
export async function saveContent(user: SessionUser, raw: ContentInput) {
  assertCan(user, 'content.edit');
  const input = contentInputSchema.parse(raw);
  const slug = slugify(input.slug || input.title);
  if (!slug) throw new DomainError('VALIDATION', 'Slug không hợp lệ', 400, { slug: 'Slug không hợp lệ' });
  const path = normPath(pathFor(input.type, slug));
  if (input.type === 'POST' && RESERVED_PATHS.some((r) => path === r)) {
    throw new DomainError('VALIDATION', 'Slug trùng với đường dẫn hệ thống', 400, { slug: 'Slug đã được hệ thống sử dụng' });
  }
  const dataParsed = DATA_SCHEMAS[input.type].safeParse(input.data);
  if (!dataParsed.success) throw new DomainError('VALIDATION', 'Dữ liệu chi tiết không hợp lệ');

  const fields = {
    type: input.type,
    slug,
    path,
    title: input.title,
    excerpt: nul(input.excerpt) ?? (input.body ? plainText(input.body, 220) : null),
    body: cleanHtml(input.body ?? ''),
    data: dataParsed.data as Prisma.InputJsonValue,
    featuredImage: nul(input.featuredImage),
    featuredAlt: nul(input.featuredAlt),
    categoryId: nul(input.categoryId),
    authorId: nul(input.authorId),
    medicalReviewerId: nul(input.medicalReviewerId),
    requiresMedicalReview: input.type === 'PAGE' && !input.requiresMedicalReview ? false : input.requiresMedicalReview,
    references: input.references as Prisma.InputJsonValue,
    seoTitle: nul(input.seoTitle),
    metaDescription: nul(input.metaDescription),
    canonical: nul(input.canonical),
    ogImage: nul(input.ogImage),
    noindex: input.noindex,
    focusKeyword: nul(input.focusKeyword),
    relatedIds: input.relatedIds,
    sortOrder: input.sortOrder,
    menuPriority: input.menuPriority,
  };

  return prisma.$transaction(async (tx) => {
    const clash = await tx.content.findFirst({ where: { OR: [{ path }, { livePath: path }], NOT: input.id ? { id: input.id } : undefined } });
    if (clash) throw new DomainError('VALIDATION', 'Đường dẫn đã tồn tại', 400, { slug: `Đã có nội dung dùng ${path}` });

    if (!input.id) {
      const c = await tx.content.create({ data: { ...fields, status: 'DRAFT', createdById: user.id, updatedById: user.id } });
      await addRevision(tx, c, user.id, 'Tạo mới');
      await audit(user.id, 'CONTENT_CREATE', 'Content', c.id, { type: c.type, path }, tx);
      return c;
    }
    const before = await tx.content.findUnique({ where: { id: input.id } });
    if (!before) throw new DomainError('NOT_FOUND', 'Không tìm thấy nội dung', 404);
    const medicalChanged = MEDICAL_FIELDS.some((f) => JSON.stringify(before[f]) !== JSON.stringify((fields as Record<string, unknown>)[f]));
    const c = await tx.content.update({
      where: { id: input.id },
      data: {
        ...fields,
        status: before.status === 'ARCHIVED' ? 'ARCHIVED' : 'DRAFT',
        updatedById: user.id,
        approvedById: null,
        publishAt: null,
        ...(medicalChanged ? { medicalReviewedAt: null, medicalReviewedByUserId: null } : {}),
      },
    });
    await addRevision(tx, c, user.id, medicalChanged ? 'Sửa nội dung' : 'Sửa SEO/hiển thị');
    await audit(user.id, 'CONTENT_UPDATE', 'Content', c.id, { medicalChanged }, tx);
    return c;
  });
}

async function load(tx: Tx, id: string) {
  const c = await tx.content.findUnique({ where: { id } });
  if (!c) throw new DomainError('NOT_FOUND', 'Không tìm thấy nội dung', 404);
  return c;
}

function assertPublishable(c: Content) {
  if (c.requiresMedicalReview && !c.medicalReviewedAt) {
    throw new DomainError('MEDICAL_REVIEW_REQUIRED', 'Nội dung y khoa phải được bác sĩ duyệt chuyên môn trước khi công khai', 409);
  }
  if (c.type === 'CASE' && !(c.data as { consent?: boolean })?.consent) {
    throw new DomainError('CONSENT_REQUIRED', 'Ca điều trị chưa ghi nhận đồng ý công khai hình ảnh của khách hàng', 409);
  }
  if (!c.title.trim()) throw new DomainError('VALIDATION', 'Thiếu tiêu đề');
}

export async function submitForReview(user: SessionUser, id: string, note?: string) {
  assertCan(user, 'content.edit');
  return prisma.$transaction(async (tx) => {
    const c = await load(tx, id);
    if (c.status !== 'DRAFT') throw new DomainError('BAD_STATE', 'Chỉ gửi duyệt được bản nháp', 409);
    const u = await tx.content.update({ where: { id }, data: { status: 'IN_REVIEW', submittedById: user.id } });
    await audit(user.id, 'CONTENT_SUBMIT', 'Content', id, { note }, tx);
    return u;
  });
}

/** Bác sĩ xác nhận đã duyệt chuyên môn (nội dung chẩn đoán, điều trị, chỉ định, kết quả). */
export async function medicalApprove(user: SessionUser, id: string, reviewerAuthorId?: string) {
  assertCan(user, 'content.medical_review');
  return prisma.$transaction(async (tx) => {
    const c = await load(tx, id);
    if (!['IN_REVIEW', 'DRAFT', 'APPROVED'].includes(c.status)) throw new DomainError('BAD_STATE', 'Trạng thái không cho phép duyệt chuyên môn', 409);
    const u = await tx.content.update({
      where: { id },
      data: { medicalReviewedAt: new Date(), medicalReviewedByUserId: user.id, medicalReviewerId: reviewerAuthorId || c.medicalReviewerId },
    });
    await audit(user.id, 'CONTENT_MEDICAL_APPROVE', 'Content', id, undefined, tx);
    return u;
  });
}

export async function rejectContent(user: SessionUser, id: string, note: string) {
  if (!can(user, 'content.publish') && !can(user, 'content.medical_review')) assertCan(user, 'content.publish');
  return prisma.$transaction(async (tx) => {
    const c = await load(tx, id);
    if (!['IN_REVIEW', 'APPROVED', 'SCHEDULED'].includes(c.status)) throw new DomainError('BAD_STATE', 'Không ở trạng thái chờ duyệt', 409);
    const u = await tx.content.update({ where: { id }, data: { status: 'DRAFT', approvedById: null, publishAt: null } });
    await audit(user.id, 'CONTENT_REJECT', 'Content', id, { note }, tx);
    return u;
  });
}

/** Duyệt xuất bản: ngay (publishAt rỗng/quá khứ) hoặc hẹn giờ. */
export async function approveAndPublish(user: SessionUser, id: string, publishAt?: Date | null) {
  assertCan(user, 'content.publish');
  const result = await prisma.$transaction(async (tx) => {
    const c = await load(tx, id);
    if (!['IN_REVIEW', 'APPROVED', 'SCHEDULED', 'DRAFT'].includes(c.status)) throw new DomainError('BAD_STATE', 'Trạng thái không cho phép xuất bản', 409);
    if (c.status === 'DRAFT' && c.createdById !== user.id && user.role !== 'ADMIN') {
      throw new DomainError('BAD_STATE', 'Bản nháp cần được gửi duyệt trước', 409);
    }
    assertPublishable(c);
    if (publishAt && publishAt.getTime() > Date.now() + 30_000) {
      const u = await tx.content.update({ where: { id }, data: { status: 'SCHEDULED', publishAt, approvedById: user.id } });
      await addRevision(tx, u, user.id, `Hẹn giờ xuất bản ${publishAt.toISOString()}`);
      await audit(user.id, 'CONTENT_SCHEDULE', 'Content', id, { publishAt }, tx);
      return { content: u, published: false as const };
    }
    const u = await tx.content.update({ where: { id }, data: { approvedById: user.id } });
    return { content: await goLive(tx, u, user.id), published: true as const };
  });
  if (result.published) await afterPublish(result.content.id);
  return result.content;
}

/** Đưa bản làm việc lên công khai (dùng chung cho xuất bản ngay và đến giờ hẹn). */
async function goLive(tx: Tx, c: Content, userId: string | null) {
  const prevLive = c.live as LiveSnapshot | null;
  const now = new Date();
  const u = await tx.content.update({
    where: { id: c.id },
    data: {
      status: 'PUBLISHED',
      live: snapshotOf(c) as unknown as Prisma.InputJsonValue,
      livePath: c.path,
      liveAt: now,
      publishedAt: c.publishedAt ?? now,
      publishAt: null,
    },
  });
  if (prevLive && prevLive.path !== c.path) {
    // Đổi URL → tự tạo chuyển hướng 301 từ URL cũ
    await tx.redirect.upsert({
      where: { fromPath: prevLive.path },
      create: { fromPath: prevLive.path, toPath: c.path, statusCode: 301, note: `Tự tạo khi đổi slug "${c.title}"` },
      update: { toPath: c.path, statusCode: 301 },
    });
    await tx.redirect.updateMany({ where: { toPath: prevLive.path }, data: { toPath: c.path } });
  }
  await tx.redirect.deleteMany({ where: { fromPath: c.path } }); // URL đã có nội dung thì bỏ chuyển hướng cũ
  await addRevision(tx, u, userId, 'Xuất bản');
  await audit(userId, 'CONTENT_PUBLISH', 'Content', c.id, { path: c.path }, tx);
  await recordSeoChange(tx, prevLive, u, userId);
  return u;
}

async function afterPublish(_id: string) {
  try {
    const { revalidatePath } = await import('next/cache');
    revalidatePath('/', 'layout');
  } catch {
    /* ngoài Next */
  }
}

/** Xuất bản các nội dung đã đến giờ hẹn. Idempotent; gọi từ cron và trước khi đọc danh sách công khai. */
export async function publishDue(now = new Date()) {
  const due = await prisma.content.findMany({ where: { status: 'SCHEDULED', publishAt: { lte: now } }, select: { id: true } });
  let n = 0;
  for (const { id } of due) {
    const done = await prisma.$transaction(async (tx) => {
      // Khóa hàng để 2 tiến trình không cùng xuất bản
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Content" WHERE id = ${id} AND status = 'SCHEDULED' AND "publishAt" <= ${now} FOR UPDATE SKIP LOCKED`;
      if (!rows.length) return false;
      const c = await load(tx, id);
      await goLive(tx, c, c.approvedById);
      return true;
    });
    if (done) n++;
  }
  if (n) await afterPublish('');
  return n;
}

export async function unpublish(user: SessionUser, id: string) {
  assertCan(user, 'content.publish');
  await prisma.$transaction(async (tx) => {
    const c = await load(tx, id);
    await tx.content.update({ where: { id }, data: { status: 'ARCHIVED', live: Prisma.DbNull, livePath: null, publishAt: null } });
    await audit(user.id, 'CONTENT_UNPUBLISH', 'Content', id, { path: c.livePath }, tx);
  });
  await afterPublish(id);
}

/** Khôi phục một phiên bản vào bản làm việc (cần duyệt lại trước khi công khai). */
export async function restoreRevision(user: SessionUser, id: string, version: number) {
  assertCan(user, 'content.edit');
  return prisma.$transaction(async (tx) => {
    const rev = await tx.contentRevision.findUnique({ where: { contentId_version: { contentId: id, version } } });
    if (!rev) throw new DomainError('NOT_FOUND', 'Không tìm thấy phiên bản', 404);
    const s = rev.snapshot as Record<string, unknown>;
    const clash = await tx.content.findFirst({ where: { OR: [{ path: s.path as string }, { livePath: s.path as string }], NOT: { id } } });
    if (clash) throw new DomainError('VALIDATION', 'Đường dẫn của phiên bản cũ đang được nội dung khác sử dụng');
    const data: Record<string, unknown> = {};
    for (const f of SNAPSHOT_FIELDS) if (f in s && f !== 'type') data[f] = s[f];
    const u = await tx.content.update({
      where: { id },
      data: { ...(data as Prisma.ContentUncheckedUpdateInput), status: 'DRAFT', approvedById: null, publishAt: null, medicalReviewedAt: null, medicalReviewedByUserId: null, updatedById: user.id },
    });
    await addRevision(tx, u, user.id, `Khôi phục từ phiên bản ${version}`);
    await audit(user.id, 'CONTENT_RESTORE', 'Content', id, { version }, tx);
    return u;
  });
}

/* ───────────── Đọc phía công khai ───────────── */
export type LiveContent = LiveSnapshot & { id: string; liveAt: Date | null; publishedAt: Date | null; updatedAt: Date };

function toLive(c: Content): LiveContent | null {
  if (!c.live) return null;
  const s = c.live as unknown as LiveSnapshot;
  return { ...s, id: c.id, liveAt: c.liveAt, publishedAt: c.publishedAt, updatedAt: c.liveAt ?? c.updatedAt };
}

export async function getLiveByPath(path: string): Promise<LiveContent | null> {
  const p = normPath(path);
  let c = await prisma.content.findUnique({ where: { livePath: p } });
  if (!c) {
    // Có thể đến giờ hẹn mà cron chưa chạy
    const sch = await prisma.content.findFirst({ where: { path: p, status: 'SCHEDULED', publishAt: { lte: new Date() } } });
    if (sch) {
      await publishDue();
      c = await prisma.content.findUnique({ where: { livePath: p } });
    }
  }
  return c ? toLive(c) : null;
}

export async function listLive(type: ContentType, opts: { take?: number; skip?: number; categoryId?: string; orderBy?: 'date' | 'sort' } = {}) {
  await publishDue();
  const rows = await prisma.content.findMany({
    where: { type, livePath: { not: null }, ...(opts.categoryId ? { categoryId: opts.categoryId } : {}) },
    orderBy: opts.orderBy === 'sort' ? [{ menuPriority: 'asc' }, { sortOrder: 'asc' }, { title: 'asc' }] : [{ publishedAt: 'desc' }],
    take: opts.take,
    skip: opts.skip,
  });
  return rows.map(toLive).filter((x): x is LiveContent => !!x);
}

export async function countLive(type: ContentType, categoryId?: string) {
  return prisma.content.count({ where: { type, livePath: { not: null }, ...(categoryId ? { categoryId } : {}) } });
}
