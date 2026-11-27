import { PrismaClient } from '@prisma/client';

const g = globalThis as unknown as { prisma?: PrismaClient };
// Giao dịch ghi sổ có nhiều truy vấn; nới thời gian chờ để chịu được độ trễ mạng tới DB đám mây
export const prisma = g.prisma ?? new PrismaClient({ transactionOptions: { timeout: 30_000, maxWait: 10_000 } });
if (process.env.NODE_ENV !== 'production') g.prisma = prisma;
export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;
