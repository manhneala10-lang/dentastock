import crypto from 'crypto';
import { prisma } from './db';

/** Giới hạn tần suất lưu trong DB (hoạt động cả trên serverless). Trả true nếu còn trong hạn mức. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + windowSec * 1000);
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (key, count, "windowEnd") VALUES (${key}, 1, ${windowEnd})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."windowEnd" < ${now} THEN 1 ELSE "RateLimit".count + 1 END,
      "windowEnd" = CASE WHEN "RateLimit"."windowEnd" < ${now} THEN ${windowEnd} ELSE "RateLimit"."windowEnd" END
    RETURNING count`;
  return (rows[0]?.count ?? 1) <= limit;
}

/** Băm IP (không lưu IP thô) */
export const hashIp = (ip: string) =>
  crypto.createHash('sha256').update(`${process.env.SESSION_SECRET ?? 'dh'}:${ip}`).digest('hex').slice(0, 24);
