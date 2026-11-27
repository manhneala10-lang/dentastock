import crypto from 'crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { prisma } from './db';
import { DomainError } from '@/lib/errors';
import type { Permission } from './permissions';

const COOKIE = 'ds_session';
const TTL_MS = 12 * 3600 * 1000;
const secret = () =>
  process.env.SESSION_SECRET ??
  crypto.createHash('sha256').update(`dentastock-session:${process.env.DATABASE_URL ?? ''}`).digest('base64url');
const sign = (v: string) => crypto.createHmac('sha256', secret()).update(v).digest('base64url');

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  roleCodes: string[];
  roleName: string;
  branchIds: string[] | 'ALL';
  permissions: Set<Permission>;
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive) throw new DomainError('INVALID_LOGIN', 'Email hoặc mật khẩu không đúng', 401);
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new DomainError('ACCOUNT_LOCKED', 'Tài khoản tạm khóa 15 phút do đăng nhập sai nhiều lần', 401);
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: failed >= 5 ? 0 : failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
    });
    throw new DomainError('INVALID_LOGIN', 'Email hoặc mật khẩu không đúng', 401);
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  const exp = Date.now() + TTL_MS;
  const payload = `${user.id}.${exp}`;
  cookies().set(COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: TTL_MS / 1000 });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'LOGIN', entityType: 'User', entityId: user.id } });
}

export function logout() {
  cookies().delete(COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const raw = cookies().get(COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split('.');
  if (!id || !exp || !sig) return null;
  const expected = sign(`${id}.${exp}`);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now()) return null;
  const user = await prisma.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } });
  if (!user || !user.isActive) return null;
  const permissions = new Set<Permission>(user.roles.flatMap((r) => r.role.permissions as Permission[]));
  const all = user.roles.some((r) => r.branchId === null);
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    roleCodes: user.roles.map((r) => r.role.code),
    roleName: user.roles[0]?.role.name ?? '',
    branchIds: all ? 'ALL' : user.roles.map((r) => r.branchId!).filter(Boolean),
    permissions,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect('/login');
  return u;
}

/** BR-AUTH-01: kiểm tra quyền phía server trước mọi thao tác. */
export function assertPermission(user: SessionUser, perm: Permission, branchId?: string) {
  if (!user.permissions.has(perm)) throw new DomainError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này', 403);
  if (branchId && user.branchIds !== 'ALL' && !user.branchIds.includes(branchId)) {
    throw new DomainError('FORBIDDEN', 'Bạn không có quyền ở chi nhánh này', 403);
  }
}
export const can = (user: SessionUser, perm: Permission) => user.permissions.has(perm);
