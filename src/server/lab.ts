/** Đơn Labo: chuyển trạng thái theo máy trạng thái SRS 5.2 (FR-E03…E06). */
import { prisma } from './db';
import { audit } from './audit';
import { assertTransition, type ActorType, type LabStatus } from '@/domain/lab/stateMachine';
import { DomainError } from '@/lib/errors';

export async function transitionLabOrder(orderId: string, to: LabStatus, actor: { id: string; type: ActorType }, note?: string | null) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "LabOrder" WHERE id = ${orderId} FOR UPDATE`;
    if (!rows.length) throw new DomainError('NOT_FOUND', 'Không tìm thấy đơn Labo', 404);
    const o = await tx.labOrder.findUniqueOrThrow({ where: { id: orderId } });
    assertTransition(o.status as LabStatus, to, actor.type, { hasTryIn: o.hasTryIn, note });
    const now = new Date();
    const data: Record<string, unknown> = { status: to };
    if (to === 'SENT') data.sentAt = now;
    if (to === 'DELIVERED') data.deliveredAt = now;
    if (to === 'RETURNED_FOR_ADJUST') data.roundNo = o.roundNo + 1;
    if (to === 'QC_FAILED') data.qcFailReason = note ?? null;
    if (to === 'SEATED') {
      data.seatedAt = now;
      if (o.caseId) await tx.treatmentCase.update({ where: { id: o.caseId }, data: { labCost: { increment: o.totalPrice } } });
    }
    const updated = await tx.labOrder.update({ where: { id: o.id }, data });
    await tx.labOrderEvent.create({ data: { labOrderId: o.id, fromStatus: o.status, toStatus: to, actorId: actor.id, actorType: actor.type, note: note ?? null } });
    await audit(tx, actor.id, 'TRANSITION', 'LabOrder', o.id, { status: o.status }, { status: to });
    return updated;
  });
}
