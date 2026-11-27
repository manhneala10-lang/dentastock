import type { Tx } from './db';
import { formatDocNo, sequenceKey } from '@/domain/stock/numbering';

/** Cấp số tiếp theo, khóa dòng để không trùng, không nhảy số (SRS 3.3). */
export async function nextDocNo(tx: Tx, prefix: string, branchCode: string, date: Date): Promise<string> {
  const key = sequenceKey(prefix, branchCode, date);
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "DocSequence" ("key", "value") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "DocSequence"."value" + 1
    RETURNING "value"`;
  return formatDocNo(prefix, branchCode, date, rows[0]!.value);
}
