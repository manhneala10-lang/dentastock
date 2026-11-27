import type { Tx } from '../db';
import { prisma } from '../db';
import { addDays, dateOnly } from '../time';

export interface Agg {
  clicks: number;
  impressions: number;
  ctr: number; // 0..1
  avgPosition: number | null; // "Vị trí trung bình" có trọng số theo lượt hiển thị
  conversions?: number;
}

export const emptyAgg = (): Agg => ({ clicks: 0, impressions: 0, ctr: 0, avgPosition: null });

/** Tổng hợp số liệu Search Console theo URL (đường dẫn) trong [start, end] (YYYY-MM-DD, bao gồm 2 đầu). */
export async function pageAgg(path: string, start: string, end: string, opts: { includeDemo?: boolean } = {}, tx: Tx = prisma): Promise<Agg> {
  const rows = await tx.searchMetric.findMany({
    where: {
      page: path,
      periodStart: { gte: dateOnly(start) },
      periodEnd: { lte: dateOnly(end) },
      ...(opts.includeDemo ? {} : { isDemo: false }),
    },
    select: { clicks: true, impressions: true, avgPosition: true },
  });
  return aggregate(rows);
}

export function aggregate(rows: { clicks: number; impressions: number; avgPosition: number }[]): Agg {
  let clicks = 0, impressions = 0, posW = 0;
  for (const r of rows) {
    clicks += r.clicks;
    impressions += r.impressions;
    posW += r.avgPosition * r.impressions;
  }
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, avgPosition: impressions ? posW / impressions : null };
}

export async function conversionsFor(path: string, start: string, end: string, includeDemo = false, tx: Tx = prisma) {
  const r = await tx.analyticsMetric.aggregate({
    where: { pagePath: path, date: { gte: dateOnly(start), lte: dateOnly(end) }, ...(includeDemo ? {} : { isDemo: false }) },
    _sum: { conversions: true, organicSessions: true },
  });
  return { conversions: r._sum.conversions ?? 0, organicSessions: r._sum.organicSessions ?? 0 };
}

export const windowBefore = (date: string, days: number) => ({ start: addDays(date, -days), end: addDays(date, -1) });
