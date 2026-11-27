import type { Prisma } from '@prisma/client';
import type { Tx } from './db';
import { prisma } from './db';

export async function audit(
  userId: string | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  detail?: unknown,
  tx: Tx = prisma,
) {
  await tx.auditLog.create({
    data: { userId, action, entityType, entityId: entityId ?? null, detail: (detail ?? undefined) as Prisma.InputJsonValue | undefined },
  });
}
