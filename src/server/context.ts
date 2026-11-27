import { cookies } from 'next/headers';
import { prisma } from './db';
import type { SessionUser } from './auth';

/** Chi nhánh đang làm việc (bộ chọn trên thanh trên cùng). */
export async function currentBranch(user: SessionUser) {
  const branches = await prisma.branch.findMany({
    where: { isActive: true, ...(user.branchIds === 'ALL' ? {} : { id: { in: user.branchIds } }) },
    orderBy: { code: 'asc' },
  });
  const wanted = cookies().get('ds_branch')?.value;
  const branch = branches.find((b) => b.id === wanted) ?? branches[0];
  if (!branch) throw new Error('Người dùng chưa được gán chi nhánh');
  return { branch, branches };
}
