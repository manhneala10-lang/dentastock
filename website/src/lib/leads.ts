import crypto from 'crypto';
import { z } from 'zod';
import type { LeadStatus, Prisma } from '@prisma/client';
import { prisma } from './db';
import { audit } from './audit';
import { DomainError } from './errors';
import { normalizeVnPhone } from './phone';
import { assertCan, type SessionUser } from './auth';
import { addDays, dateOnly, vnDate, vnToUtc } from './time';

export const SERVICE_OPTIONS = [
  'Chỉnh nha / Niềng răng',
  'Cấy ghép Implant',
  'Răng sứ & Veneer',
  'Nhổ răng khôn',
  'Tẩy trắng răng',
  'Nhổ răng sữa / răng hàm',
  'Khám & chăm sóc định kỳ',
  'Khác / Cần tư vấn',
] as const;

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  NEW: 'Mới',
  CONTACTED: 'Đã liên hệ',
  BOOKED: 'Đã đặt lịch',
  ARRIVED: 'Đã đến',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Hủy',
};
export const PIPELINE: LeadStatus[] = ['NEW', 'CONTACTED', 'BOOKED', 'ARRIVED', 'COMPLETED'];

const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  NEW: ['CONTACTED', 'BOOKED', 'CANCELLED'],
  CONTACTED: ['BOOKED', 'CANCELLED'],
  BOOKED: ['ARRIVED', 'CONTACTED', 'CANCELLED'], // CONTACTED = dời lịch, cần hẹn lại
  ARRIVED: ['COMPLETED', 'BOOKED', 'CANCELLED'], // BOOKED = hẹn buổi tiếp theo
  COMPLETED: [],
  CANCELLED: ['NEW'], // mở lại
};
export const allowedNext = (s: LeadStatus) => TRANSITIONS[s];

/* ───────────── Token thời gian của biểu mẫu (chống bot gửi tức thì) ───────────── */
const formSecret = () => process.env.SESSION_SECRET ?? 'dh-form';
export function issueFormToken(now = Date.now()) {
  const sig = crypto.createHmac('sha256', formSecret()).update(`form:${now}`).digest('base64url').slice(0, 16);
  return `${now}.${sig}`;
}
export function checkFormToken(tok: string | undefined, now = Date.now()): 'ok' | 'too-fast' | 'invalid' {
  if (!tok) return 'invalid';
  const [ts, sig] = tok.split('.');
  const t = Number(ts);
  const exp = crypto.createHmac('sha256', formSecret()).update(`form:${t}`).digest('base64url').slice(0, 16);
  if (!t || sig !== exp) return 'invalid';
  if (now - t < 2500) return 'too-fast';
  if (now - t > 24 * 3600_000) return 'invalid';
  return 'ok';
}

/* ───────────── Khách gửi yêu cầu ───────────── */
export const publicLeadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập họ và tên')
    .max(80, 'Họ tên quá dài')
    .regex(/^[\p{L}\s.'-]+$/u, 'Họ tên chỉ gồm chữ cái'),
  phone: z.string().trim().min(1, 'Vui lòng nhập số điện thoại').max(20, 'Số điện thoại Việt Nam gồm 10 số, ví dụ 0989 578 325'),
  serviceInterest: z.string().trim().max(80).optional().default(''),
  preferredDate: z.string().trim().optional().default(''),
  message: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự').optional().default(''),
  idempotencyKey: z.string().uuid().optional(),
  source: z.string().max(40).optional().default('website'),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(150).optional(),
  utmTerm: z.string().max(150).optional(),
  utmContent: z.string().max(150).optional(),
  referrer: z.string().max(500).optional(),
  landingPage: z.string().max(500).optional(),
});
export type PublicLeadInput = z.input<typeof publicLeadSchema>;

export interface LeadResult {
  code: string;
  duplicate: boolean;
  status: LeadStatus;
}

function newCode(now = new Date()) {
  const d = vnDate(now);
  return `DH-${d.slice(8, 10)}${d.slice(5, 7)}-${crypto.randomInt(1000, 9999)}`;
}

export async function createLeadFromWebsite(raw: PublicLeadInput, meta: { ipHash?: string; isTest?: boolean } = {}): Promise<LeadResult> {
  const parsed = publicLeadSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    throw new DomainError('VALIDATION', 'Vui lòng kiểm tra lại thông tin', 400, fields);
  }
  const input = parsed.data;
  const phone = normalizeVnPhone(input.phone);
  if (!phone) throw new DomainError('VALIDATION', 'Số điện thoại chưa đúng', 400, { phone: 'Số điện thoại Việt Nam gồm 10 số, ví dụ 0989 578 325' });
  if (input.serviceInterest && !(SERVICE_OPTIONS as readonly string[]).includes(input.serviceInterest)) {
    throw new DomainError('VALIDATION', 'Dịch vụ không hợp lệ', 400, { serviceInterest: 'Vui lòng chọn dịch vụ trong danh sách' });
  }
  let preferredDate: Date | null = null;
  if (input.preferredDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.preferredDate)) throw new DomainError('VALIDATION', 'Ngày không hợp lệ', 400, { preferredDate: 'Ngày không hợp lệ' });
    const today = vnDate();
    if (input.preferredDate < today) throw new DomainError('VALIDATION', 'Ngày đã qua', 400, { preferredDate: 'Vui lòng chọn từ hôm nay trở đi' });
    if (input.preferredDate > addDays(today, 180)) throw new DomainError('VALIDATION', 'Ngày quá xa', 400, { preferredDate: 'Vui lòng chọn trong 6 tháng tới' });
    preferredDate = dateOnly(input.preferredDate);
  }

  // 1) Gửi lại cùng một biểu mẫu (bấm 2 lần, mạng chập chờn) → trả về bản ghi cũ
  if (input.idempotencyKey) {
    const same = await prisma.lead.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (same) return { code: same.code, duplicate: true, status: same.status };
  }
  // 2) Cùng số điện thoại + cùng dịch vụ trong 24 giờ, yêu cầu còn đang mở → gộp vào yêu cầu cũ
  const open = await prisma.lead.findFirst({
    where: {
      phone,
      serviceInterest: input.serviceInterest || null,
      status: { in: ['NEW', 'CONTACTED'] },
      createdAt: { gte: new Date(Date.now() - 24 * 3600_000) },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (open) {
    if (input.idempotencyKey && open.idempotencyKey === input.idempotencyKey) return { code: open.code, duplicate: true, status: open.status };
    await prisma.leadEvent.create({
      data: { leadId: open.id, type: 'DUPLICATE_SUBMIT', note: [input.preferredDate && `Ngày mong muốn: ${input.preferredDate}`, input.message].filter(Boolean).join(' · ') || null },
    });
    return { code: open.code, duplicate: true, status: open.status };
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const lead = await prisma.lead.create({
        data: {
          code: newCode(),
          fullName: input.fullName.replace(/\s+/g, ' '),
          phone,
          serviceInterest: input.serviceInterest || null,
          preferredDate,
          message: input.message || null,
          source: input.utmSource ? 'website' : input.source || 'website',
          utmSource: input.utmSource,
          utmMedium: input.utmMedium,
          utmCampaign: input.utmCampaign,
          utmTerm: input.utmTerm,
          utmContent: input.utmContent,
          referrer: input.referrer,
          landingPage: input.landingPage,
          idempotencyKey: input.idempotencyKey,
          ipHash: meta.ipHash,
          consent: true,
          isTest: !!meta.isTest,
          events: { create: { type: 'CREATED', toStatus: 'NEW', note: 'Khách gửi yêu cầu từ website' } },
        },
      });
      return { code: lead.code, duplicate: false, status: lead.status };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'P2002') {
        const target = String((e as { meta?: { target?: unknown } }).meta?.target ?? '');
        if (target.includes('idempotencyKey') && input.idempotencyKey) {
          const same = await prisma.lead.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
          if (same) return { code: same.code, duplicate: true, status: same.status };
        }
        continue; // trùng mã, thử mã khác
      }
      throw e;
    }
  }
  throw new DomainError('INTERNAL', 'Không tạo được yêu cầu, vui lòng thử lại', 500);
}

/* ───────────── Nhân viên xử lý ───────────── */
export const manualLeadSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim(),
  serviceInterest: z.string().max(80).optional().default(''),
  source: z.enum(['phone', 'zalo', 'facebook', 'walk-in', 'referral', 'website', 'other']),
  message: z.string().max(1000).optional().default(''),
});

export async function createLeadManual(user: SessionUser, raw: z.input<typeof manualLeadSchema>) {
  assertCan(user, 'crm.edit');
  const input = manualLeadSchema.parse(raw);
  const phone = normalizeVnPhone(input.phone);
  if (!phone) throw new DomainError('VALIDATION', 'Số điện thoại không hợp lệ', 400, { phone: 'Số điện thoại không hợp lệ' });
  const lead = await prisma.lead.create({
    data: {
      code: newCode(),
      fullName: input.fullName,
      phone,
      serviceInterest: input.serviceInterest || null,
      source: input.source,
      message: input.message || null,
      consent: true,
      events: { create: { type: 'CREATED', toStatus: 'NEW', note: `Nhân viên tạo (${input.source})`, userId: user.id } },
    },
  });
  await audit(user.id, 'LEAD_CREATE', 'Lead', lead.id);
  return lead;
}

export async function changeLeadStatus(user: SessionUser, id: string, to: LeadStatus, opts: { appointmentAt?: Date | null; note?: string } = {}) {
  assertCan(user, 'crm.edit');
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ status: LeadStatus }[]>`SELECT status FROM "Lead" WHERE id = ${id} FOR UPDATE`;
    if (!rows.length) throw new DomainError('NOT_FOUND', 'Không tìm thấy khách hàng', 404);
    const from = rows[0].status;
    if (from === to) return tx.lead.findUniqueOrThrow({ where: { id } });
    if (!TRANSITIONS[from].includes(to)) {
      throw new DomainError('BAD_TRANSITION', `Không thể chuyển từ "${LEAD_STATUS_LABEL[from]}" sang "${LEAD_STATUS_LABEL[to]}"`, 409);
    }
    const data: Prisma.LeadUpdateInput = { status: to };
    if (to === 'BOOKED') {
      if (!opts.appointmentAt) throw new DomainError('VALIDATION', 'Cần nhập ngày giờ hẹn đã xác nhận với khách', 400, { appointmentAt: 'Bắt buộc' });
      data.appointmentAt = opts.appointmentAt;
      data.confirmedAt = new Date();
      data.confirmedById = user.id;
    }
    if (to === 'CANCELLED' && !opts.note?.trim()) throw new DomainError('VALIDATION', 'Vui lòng ghi lý do hủy', 400, { note: 'Bắt buộc' });
    const lead = await tx.lead.update({ where: { id }, data });
    await tx.leadEvent.create({
      data: {
        leadId: id,
        type: 'STATUS',
        fromStatus: from,
        toStatus: to,
        note: [opts.note, to === 'BOOKED' && opts.appointmentAt ? `Lịch hẹn: ${opts.appointmentAt.toISOString()}` : null].filter(Boolean).join(' · ') || null,
        userId: user.id,
      },
    });
    await audit(user.id, 'LEAD_STATUS', 'Lead', id, { from, to }, tx);
    return lead;
  });
}

export async function addLeadNote(user: SessionUser, id: string, note: string, type: 'NOTE' | 'CALL' = 'NOTE') {
  assertCan(user, 'crm.edit');
  const n = note.trim();
  if (!n) throw new DomainError('VALIDATION', 'Ghi chú trống');
  if (n.length > 2000) throw new DomainError('VALIDATION', 'Ghi chú tối đa 2000 ký tự');
  await prisma.leadEvent.create({ data: { leadId: id, type, note: n, userId: user.id } });
  await prisma.lead.update({ where: { id }, data: { updatedAt: new Date() } });
}

export async function assignLead(user: SessionUser, id: string, assigneeId: string | null) {
  assertCan(user, 'crm.assign');
  if (assigneeId) {
    const a = await prisma.user.findUnique({ where: { id: assigneeId } });
    if (!a || !a.isActive || !['ADMIN', 'RECEPTION'].includes(a.role)) throw new DomainError('VALIDATION', 'Người phụ trách không hợp lệ');
  }
  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data: { assignedToId: assigneeId } }),
    prisma.leadEvent.create({ data: { leadId: id, type: 'ASSIGN', note: assigneeId ? `Phân công cho ${assigneeId}` : 'Bỏ phân công', userId: user.id } }),
  ]);
  await audit(user.id, 'LEAD_ASSIGN', 'Lead', id, { assigneeId });
}

export async function setFollowUp(user: SessionUser, id: string, at: Date | null, note?: string) {
  assertCan(user, 'crm.edit');
  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data: { followUpAt: at } }),
    prisma.leadEvent.create({ data: { leadId: id, type: 'FOLLOW_UP', note: at ? `Nhắc theo dõi ${at.toISOString()}${note ? ' · ' + note : ''}` : 'Bỏ nhắc theo dõi', userId: user.id } }),
  ]);
}

/* ───────────── Danh sách, xuất CSV, báo cáo ───────────── */
export interface LeadFilter {
  q?: string;
  status?: LeadStatus | '';
  source?: string;
  assignee?: string;
  from?: string; // YYYY-MM-DD
  to?: string;
  due?: '1' | '';
  includeTest?: boolean;
}

export function leadWhere(f: LeadFilter): Prisma.LeadWhereInput {
  const w: Prisma.LeadWhereInput = {};
  if (!f.includeTest) w.isTest = false;
  if (f.status) w.status = f.status;
  if (f.source) w.OR = [{ source: f.source }, { utmSource: f.source }];
  if (f.assignee === 'none') w.assignedToId = null;
  else if (f.assignee) w.assignedToId = f.assignee;
  if (f.from || f.to) w.createdAt = { ...(f.from ? { gte: vnToUtc(f.from) } : {}), ...(f.to ? { lt: vnToUtc(addDays(f.to, 1)) } : {}) };
  if (f.due === '1') w.followUpAt = { lte: vnToUtc(addDays(vnDate(), 1)) };
  if (f.q?.trim()) {
    const q = f.q.trim();
    const digits = q.replace(/\D/g, '');
    const or: Prisma.LeadWhereInput[] = [{ fullName: { contains: q, mode: 'insensitive' } }, { code: { contains: q.toUpperCase() } }];
    if (digits.length >= 3) or.push({ phone: { contains: digits.replace(/^84/, '0') } });
    w.AND = [{ OR: or }];
  }
  return w;
}

export async function listLeads(user: SessionUser, f: LeadFilter, page = 1, pageSize = 30) {
  assertCan(user, 'crm.view');
  const where = leadWhere(f);
  const [rows, total] = await Promise.all([
    prisma.lead.findMany({ where, orderBy: [{ createdAt: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { assignedTo: { select: { fullName: true } } } }),
    prisma.lead.count({ where }),
  ]);
  return { rows, total };
}

const csvCell = (v: unknown) => {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // chống CSV/Excel formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportLeadsCsv(user: SessionUser, f: LeadFilter) {
  assertCan(user, 'crm.export');
  const rows = await prisma.lead.findMany({ where: leadWhere(f), orderBy: { createdAt: 'desc' }, include: { assignedTo: { select: { fullName: true } } }, take: 20000 });
  const header = ['Mã', 'Ngày tạo', 'Họ tên', 'Điện thoại', 'Dịch vụ', 'Ngày mong muốn', 'Trạng thái', 'Lịch hẹn xác nhận', 'Phụ trách', 'Nguồn', 'utm_source', 'utm_medium', 'utm_campaign', 'Trang đến'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [r.code, r.createdAt, r.fullName, r.phone, r.serviceInterest, r.preferredDate?.toISOString().slice(0, 10), LEAD_STATUS_LABEL[r.status], r.appointmentAt, r.assignedTo?.fullName, r.source, r.utmSource, r.utmMedium, r.utmCampaign, r.landingPage]
        .map(csvCell)
        .join(','),
    );
  }
  await audit(user.id, 'LEAD_EXPORT', 'Lead', null, { filter: f, rows: rows.length });
  return '﻿' + lines.join('\r\n');
}

/** Báo cáo chuyển đổi theo nguồn — chỉ số tổng hợp, không có dữ liệu cá nhân. */
export async function conversionReport(user: SessionUser, from: string, to: string) {
  assertCan(user, 'crm.report');
  const where: Prisma.LeadWhereInput = { isTest: false, createdAt: { gte: vnToUtc(from), lt: vnToUtc(addDays(to, 1)) } };
  const leads = await prisma.lead.findMany({ where, select: { id: true, source: true, utmSource: true, utmMedium: true, status: true } });
  const reached = await prisma.leadEvent.findMany({
    where: { leadId: { in: leads.map((l) => l.id) }, type: 'STATUS', toStatus: { in: ['BOOKED', 'ARRIVED', 'COMPLETED'] } },
    select: { leadId: true, toStatus: true },
  });
  const booked = new Set(reached.filter((e) => e.toStatus === 'BOOKED').map((e) => e.leadId));
  const arrived = new Set(reached.filter((e) => e.toStatus === 'ARRIVED' || e.toStatus === 'COMPLETED').map((e) => e.leadId));
  const bySource = new Map<string, { source: string; leads: number; booked: number; arrived: number }>();
  for (const l of leads) {
    const key = l.utmSource ? `${l.utmSource}${l.utmMedium ? ' / ' + l.utmMedium : ''}` : l.source;
    const row = bySource.get(key) ?? { source: key, leads: 0, booked: 0, arrived: 0 };
    row.leads++;
    if (booked.has(l.id)) row.booked++;
    if (arrived.has(l.id)) row.arrived++;
    bySource.set(key, row);
  }
  const rows = [...bySource.values()].sort((a, b) => b.leads - a.leads).map((r) => ({ ...r, bookRate: r.leads ? r.booked / r.leads : 0, arriveRate: r.leads ? r.arrived / r.leads : 0 }));
  const total = rows.reduce((a, r) => ({ leads: a.leads + r.leads, booked: a.booked + r.booked, arrived: a.arrived + r.arrived }), { leads: 0, booked: 0, arrived: 0 });
  return { rows, total };
}
