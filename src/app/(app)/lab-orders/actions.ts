'use server';
import { revalidatePath } from 'next/cache';
import { requireUser, assertPermission } from '@/server/auth';
import { transitionLabOrder } from '@/server/lab';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import type { LabStatus } from '@/domain/lab/stateMachine';

export async function transitionAction(_prev: { error?: string } | undefined, fd: FormData) {
  try {
    const user = await requireUser();
    const id = String(fd.get('id'));
    const to = String(fd.get('to')) as LabStatus;
    const o = await prisma.labOrder.findUniqueOrThrow({ where: { id } });
    assertPermission(user, ['ACCEPTED', 'QC_FAILED'].includes(to) ? 'lab_order.qc' : 'lab_order.update_status', o.branchId);
    await transitionLabOrder(id, to, { id: user.id, type: 'STAFF' }, String(fd.get('note') ?? '') || null);
    revalidatePath('/', 'layout');
    return {};
  } catch (e) {
    return { error: e instanceof DomainError ? e.message : 'Không chuyển được trạng thái' };
  }
}
