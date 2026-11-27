'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser, assertPermission } from '@/server/auth';
import { approveDocument, rejectDocument } from '@/server/posting';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';

export async function decideAction(_p: { error?: string } | undefined, fd: FormData) {
  let done: string;
  try {
    const user = await requireUser();
    const id = String(fd.get('id'));
    const doc = await prisma.stockDocument.findUniqueOrThrow({ where: { id } });
    assertPermission(user, 'approval.decide', doc.branchId);
    if (fd.get('decision') === 'approve') {
      await approveDocument(id, user.id);
      done = `Đã duyệt và ghi sổ ${doc.docNo}`;
    } else {
      await rejectDocument(id, user.id, String(fd.get('reason') ?? ''));
      done = `Đã từ chối ${doc.docNo}`;
    }
  } catch (e) {
    return { error: e instanceof DomainError ? e.message : 'Có lỗi xảy ra' };
  }
  revalidatePath('/', 'layout');
  redirect(`/approvals?done=${encodeURIComponent(done)}`);
}
