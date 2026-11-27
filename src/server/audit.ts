import type { Prisma } from '@prisma/client';
import type { Tx } from './db';

/** Ghi AuditLog trong cùng transaction (SRS 10.3 quy tắc 5). */
export async function audit(tx: Tx, userId: string | null, action: string, entityType: string, entityId: string, before?: unknown, after?: unknown) {
  await tx.auditLog.create({
    data: {
      userId,
      action,
      entityType,
      entityId,
      before: (before ?? undefined) as Prisma.InputJsonValue | undefined,
      after: (after ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}
