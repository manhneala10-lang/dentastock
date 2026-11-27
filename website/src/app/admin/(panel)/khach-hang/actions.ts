'use server';
import type { LeadStatus } from '@prisma/client';
import { requireUser } from '@/lib/auth';
import { guarded, str } from '@/lib/admin';
import { addLeadNote, assignLead, changeLeadStatus, createLeadManual, setFollowUp } from '@/lib/leads';
import { fromVnInput } from '@/lib/time';

export async function statusAction(fd: FormData) {
  const id = str(fd, 'id');
  await guarded(`/admin/khach-hang/${id}/`, async () => {
    const u = await requireUser();
    await changeLeadStatus(u, id, str(fd, 'to') as LeadStatus, { appointmentAt: fromVnInput(str(fd, 'appointmentAt')), note: str(fd, 'note') });
    return { msg: 'Đã cập nhật trạng thái' };
  });
}
export async function noteAction(fd: FormData) {
  const id = str(fd, 'id');
  await guarded(`/admin/khach-hang/${id}/`, async () => {
    const u = await requireUser();
    await addLeadNote(u, id, str(fd, 'note'), str(fd, 'type') === 'CALL' ? 'CALL' : 'NOTE');
    return { msg: 'Đã ghi chú' };
  });
}
export async function assignAction(fd: FormData) {
  const id = str(fd, 'id');
  await guarded(`/admin/khach-hang/${id}/`, async () => {
    const u = await requireUser();
    await assignLead(u, id, str(fd, 'assigneeId') || null);
    return { msg: 'Đã phân công' };
  });
}
export async function followUpAction(fd: FormData) {
  const id = str(fd, 'id');
  await guarded(`/admin/khach-hang/${id}/`, async () => {
    const u = await requireUser();
    await setFollowUp(u, id, fromVnInput(str(fd, 'followUpAt')), str(fd, 'note'));
    return { msg: 'Đã đặt nhắc theo dõi' };
  });
}
export async function createAction(fd: FormData) {
  await guarded('/admin/khach-hang/moi/', async () => {
    const u = await requireUser();
    const l = await createLeadManual(u, {
      fullName: str(fd, 'fullName'), phone: str(fd, 'phone'), serviceInterest: str(fd, 'serviceInterest'),
      source: str(fd, 'source') as 'phone', message: str(fd, 'message'),
    });
    return { to: `/admin/khach-hang/${l.id}/`, msg: 'Đã tạo khách hàng' };
  });
}
