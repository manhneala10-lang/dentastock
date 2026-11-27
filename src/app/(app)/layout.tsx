import { requireUser } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { prisma } from '@/server/db';
import { Sidebar } from '@/components/Sidebar';
import { Topbar } from '@/components/Topbar';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { branch, branches } = await currentBranch(user);
  const [pending, unread] = await Promise.all([
    prisma.stockDocument.count({ where: { branchId: branch.id, status: 'PENDING_APPROVAL', NOT: { createdById: user.id } } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return (
    <div className="shell">
      <Sidebar pendingCount={user.permissions.has('approval.decide') ? pending : 0} />
      <main className="main">
        <Topbar branches={branches} branchId={branch.id} userName={user.fullName} roleName={user.roleName} unread={unread} />
        {children}
      </main>
    </div>
  );
}
