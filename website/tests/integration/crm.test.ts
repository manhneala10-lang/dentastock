import { beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/db';
import { addLeadNote, assignLead, changeLeadStatus, conversionReport, createLeadFromWebsite, exportLeadsCsv, listLeads } from '@/lib/leads';
import { addDays, vnDate } from '@/lib/time';
import { makeUser, resetDb } from '../helpers';

beforeEach(resetDb);
const tomorrow = () => addDays(vnDate(), 1);

describe('Luồng 1: khách đặt lịch → CRM → lễ tân cập nhật', () => {
  it('lưu đúng thông tin, phân biệt yêu cầu mới và lịch đã xác nhận', async () => {
    const r = await createLeadFromWebsite({ fullName: 'Nguyễn Văn An', phone: '0912 345 678', serviceInterest: 'Cấy ghép Implant', preferredDate: tomorrow(), idempotencyKey: randomUUID(), utmSource: 'google', utmMedium: 'organic', landingPage: '/dich-vu/cay-ghep-implant/' });
    expect(r.duplicate).toBe(false);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { code: r.code } });
    expect(lead).toMatchObject({ fullName: 'Nguyễn Văn An', phone: '0912345678', serviceInterest: 'Cấy ghép Implant', status: 'NEW', appointmentAt: null, utmSource: 'google' });
    expect(lead.preferredDate?.toISOString().slice(0, 10)).toBe(tomorrow());

    const rec = await makeUser('RECEPTION');
    await changeLeadStatus(rec, lead.id, 'CONTACTED', { note: 'Đã gọi' });
    await expect(changeLeadStatus(rec, lead.id, 'BOOKED')).rejects.toThrow(/ngày giờ hẹn/);
    const at = new Date(Date.now() + 2 * 86400_000);
    await changeLeadStatus(rec, lead.id, 'BOOKED', { appointmentAt: at });
    await changeLeadStatus(rec, lead.id, 'ARRIVED');
    await changeLeadStatus(rec, lead.id, 'COMPLETED');
    await addLeadNote(rec, lead.id, 'Khách hài lòng', 'NOTE');
    await assignLead(rec, lead.id, rec.id);
    const done = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id }, include: { events: true } });
    expect(done.status).toBe('COMPLETED');
    expect(done.confirmedById).toBe(rec.id);
    expect(done.appointmentAt?.getTime()).toBe(at.getTime());
    expect(done.events.filter((e) => e.type === 'STATUS').map((e) => e.toStatus)).toEqual(expect.arrayContaining(['CONTACTED', 'BOOKED', 'ARRIVED', 'COMPLETED']));
    await expect(changeLeadStatus(rec, lead.id, 'NEW')).rejects.toThrow(/Không thể chuyển/);
    const rep = await conversionReport(await makeUser('SEO'), addDays(vnDate(), -1), vnDate());
    expect(rep.total).toEqual({ leads: 1, booked: 1, arrived: 1 });
    expect(rep.rows[0].source).toBe('google / organic');
  });

  it('kiểm tra dữ liệu đầu vào với thông báo dễ hiểu', async () => {
    await expect(createLeadFromWebsite({ fullName: 'A', phone: '0912345678' })).rejects.toMatchObject({ fields: { fullName: expect.any(String) } });
    await expect(createLeadFromWebsite({ fullName: 'Trần Bình', phone: '12345' })).rejects.toMatchObject({ fields: { phone: expect.stringMatching(/10 số/) } });
    await expect(createLeadFromWebsite({ fullName: 'Trần Bình', phone: '0912345678', preferredDate: '2020-01-01' })).rejects.toMatchObject({ fields: { preferredDate: expect.any(String) } });
    await expect(createLeadFromWebsite({ fullName: 'Trần Bình', phone: '0912345678', serviceInterest: 'Hack' })).rejects.toMatchObject({ fields: { serviceInterest: expect.any(String) } });
    await expect(createLeadFromWebsite({ fullName: '<script>', phone: '0912345678' })).rejects.toBeTruthy();
  });

  it('không tạo bản ghi trùng khi gửi lại (idempotency + gộp cùng SĐT/dịch vụ)', async () => {
    const key = randomUUID();
    const input = { fullName: 'Lê Hoa', phone: '0987654321', serviceInterest: 'Chỉnh nha / Niềng răng', idempotencyKey: key };
    const [a, b] = await Promise.all([createLeadFromWebsite(input), createLeadFromWebsite(input)]);
    expect(a.code).toBe(b.code);
    const c = await createLeadFromWebsite({ ...input, idempotencyKey: randomUUID() });
    expect(c).toMatchObject({ code: a.code, duplicate: true });
    expect(await prisma.lead.count()).toBe(1);
    expect(await prisma.leadEvent.count({ where: { type: 'DUPLICATE_SUBMIT' } })).toBe(1);
    const d = await createLeadFromWebsite({ ...input, serviceInterest: 'Cấy ghép Implant', idempotencyKey: randomUUID() });
    expect(d.duplicate).toBe(false);
  });
});

describe('Luồng 5: người thiếu quyền bị chặn xem/xuất dữ liệu khách hàng', () => {
  it('biên tập, SEO, bác sĩ không xem được; lễ tân không xuất CSV; quản trị xuất được và có nhật ký', async () => {
    await createLeadFromWebsite({ fullName: 'Phạm Mai', phone: '0911222333', idempotencyKey: randomUUID() });
    for (const role of ['EDITOR', 'SEO', 'DOCTOR'] as const) {
      const u = await makeUser(role);
      await expect(listLeads(u, {})).rejects.toMatchObject({ status: 403 });
      await expect(exportLeadsCsv(u, {})).rejects.toMatchObject({ status: 403 });
    }
    const rec = await makeUser('RECEPTION');
    expect((await listLeads(rec, {})).total).toBe(1);
    await expect(exportLeadsCsv(rec, {})).rejects.toMatchObject({ status: 403 });
    const adm = await makeUser('ADMIN');
    const csv = await exportLeadsCsv(adm, {});
    expect(csv).toContain('Phạm Mai');
    expect(await prisma.auditLog.count({ where: { action: 'LEAD_EXPORT', userId: adm.id } })).toBe(1);
  });
  it('CSV chống chèn công thức Excel', async () => {
    await prisma.lead.create({ data: { code: 'DH-X', fullName: '=HYPERLINK("x")', phone: '0911222444' } });
    const csv = await exportLeadsCsv(await makeUser('ADMIN'), {});
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
