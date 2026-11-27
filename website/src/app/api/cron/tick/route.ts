import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { env } from '@/lib/env';
import { publishDue } from '@/lib/content';
import { runSeoDaily, shouldRunScheduled } from '@/lib/seo/job';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Gọi mỗi giờ (Vercel Cron / crontab): xuất bản bài hẹn giờ + chạy vòng SEO khi đến giờ cấu hình. */
export async function GET(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  const expected = `Bearer ${env.cronSecret}`;
  if (!env.cronSecret || auth.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return NextResponse.json({ message: 'unauthorized' }, { status: 401 });
  }
  const published = await publishDue();
  const decision = await shouldRunScheduled();
  if (!decision.run) return NextResponse.json({ published, seo: decision.reason });
  const run = await runSeoDaily(decision.retry ? 'retry' : 'cron');
  return NextResponse.json({ published, seo: { id: run.id, status: run.status, attempt: run.attempt } });
}
