import type { Role } from '@prisma/client';
import { prisma } from '@/lib/db';
import { userFromId, type SessionUser } from '@/lib/auth';

export async function resetDb() {
  const tables = ['SeoCheckpoint', 'SeoChange', 'SeoTask', 'Opportunity', 'JobRun', 'DataImport', 'SearchMetric', 'AnalyticsMetric', 'Keyword', 'LeadEvent', 'Lead', 'RateLimit', 'ContentRevision', 'Content', 'Category', 'Author', 'SettingRevision', 'Setting', 'Redirect', 'PriceItem', 'Media', 'AuditLog', 'User'];
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(',')} CASCADE`);
}

export async function makeUser(role: Role, email = `${role.toLowerCase()}@t.local`): Promise<SessionUser> {
  const u = await prisma.user.create({ data: { email, fullName: role, role, passwordHash: 'x' } });
  return (await userFromId(u.id))!;
}
