import type { Content, Prisma } from '@prisma/client';
import type { Tx } from '../db';
import { addDays, dateOnly, vnDate } from '../time';
import { conversionsFor, pageAgg, windowBefore } from './metrics';

type Snap = { path: string; title: string; body: string; seoTitle: string | null; metaDescription: string | null; data: unknown } | null;

export const CHECKPOINT_DAYS = [7, 14, 28] as const;

/** Ghi nhận thay đổi nội dung kèm chỉ số 28 ngày trước đó, và tạo mốc đánh giá 7/14/28 ngày. */
export async function recordSeoChange(tx: Tx, prev: Snap, next: Content, userId: string | null, taskId?: string) {
  const changes: string[] = [];
  let changeType = 'NEW_PUBLISH';
  if (prev) {
    if (prev.seoTitle !== next.seoTitle || prev.title !== next.title) changes.push('title');
    if (prev.metaDescription !== next.metaDescription) changes.push('meta description');
    if (prev.body !== next.body) changes.push('nội dung');
    if (JSON.stringify((prev.data as { faqs?: unknown })?.faqs ?? null) !== JSON.stringify((next.data as { faqs?: unknown })?.faqs ?? null)) changes.push('FAQ');
    if (prev.path !== next.path) changes.push('URL');
    if (!changes.length) return null;
    changeType = changes.includes('nội dung') ? 'BODY_UPDATE' : changes.includes('FAQ') ? 'FAQ' : 'TITLE_META';
  }
  const today = vnDate();
  const w = windowBefore(today, 28);
  const baseline = { window: w, ...(await pageAgg(next.path, w.start, w.end, {}, tx)), ...(await conversionsFor(next.path, w.start, w.end, false, tx)) };
  const change = await tx.seoChange.create({
    data: {
      contentId: next.id,
      path: next.path,
      changeType,
      summary: prev ? `Cập nhật ${changes.join(', ')}` : 'Xuất bản lần đầu',
      appliedAt: new Date(),
      baseline: baseline as unknown as Prisma.InputJsonValue,
      taskId: taskId ?? null,
      userId,
      checkpoints: { create: CHECKPOINT_DAYS.map((d) => ({ dayOffset: d, dueDate: dateOnly(addDays(today, d)) })) },
    },
  });
  return change;
}
