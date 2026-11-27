'use server';
import { revalidatePath } from 'next/cache';
import { ZodError } from 'zod';
import { requireUser, assertPermission } from '@/server/auth';
import { confirmCaseIssue } from '@/server/caseIssue';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';

export async function confirmIssueAction(raw: { caseId: string }) {
  try {
    const user = await requireUser();
    const tc = await prisma.treatmentCase.findUniqueOrThrow({ where: { id: raw.caseId } });
    assertPermission(user, 'issue_case.create', tc.branchId);
    const doc = await confirmCaseIssue(raw, user.id);
    revalidatePath('/', 'layout');
    return { ok: true as const, docNo: doc.docNo };
  } catch (e) {
    return { ok: false as const, error: e instanceof DomainError ? e.message : e instanceof ZodError ? 'Dữ liệu chưa hợp lệ' : 'Có lỗi xảy ra, vui lòng thử lại' };
  }
}
