import crypto from 'crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import type { Role } from '@prisma/client';
import { prisma } from './db';
import { DomainError } from './errors';
import { ROLE_PERMISSIONS, type Permission } from './permissions';

const COOKIE = 'dh_admin';
const TTL_MS = 10 * 3600 * 1000;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production' && process.env.SITE_ENV === 'production') {
    throw new Error('SESSION_SECRET phải dài ít nhất 32 ký tự trên production');
  }
  return crypto.createHash('sha256').update(`dh-dev:${process.env.DATABASE_URL ?? ''}`).digest('base64url');
}
const sign = (v: string) => crypto.createHmac('sha256', secret()).update(v).digest('base64url');

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  permissions: ReadonlySet<Permission>;
}

export function makeSessionToken(userId: string, now = Date.now()) {
  const payload = `${userId}.${now + TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(raw: string | undefined, now = Date.now()): string | null {
  if (!raw) return null;
  const [id, exp, sig] = raw.split('.');
  if (!id || !exp || !sig) return null;
  const expected = sign(`${id}.${exp}`);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < now) return null;
  return id;
}

/** Xác thực mật khẩu; khóa 15 phút sau 5 lần sai. Không tiết lộ email có tồn tại hay không. */
export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive) {
    await bcrypt.compare(password, '$2a$10$abcdefghijklmnopqrstuuF0v3TgrNsTj6PjDq6t1aZ5mU4G3XG7e'); // cân bằng thời gian
    throw new DomainError('INVALID_LOGIN', 'Email hoặc mật khẩu không đúng', 401);
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new DomainError('LOCKED', 'Tài khoản tạm khóa 15 phút do đăng nhập sai nhiều lần', 401);
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: failed >= 5 ? 0 : failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
    });
    await prisma.auditLog.create({ data: { userId: user.id, action: 'LOGIN_FAILED', entityType: 'User', entityId: user.id } });
    throw new DomainError('INVALID_LOGIN', 'Email hoặc mật khẩu không đúng', 401);
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'LOGIN', entityType: 'User', entityId: user.id } });
  return user;
}

export async function startSession(userId: string) {
  cookies().set(COOKIE, makeSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export function endSession() {
  cookies().delete(COOKIE);
}

export async function userFromId(id: string | null): Promise<SessionUser | null> {
  if (!id) return null;
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || !u.isActive) return null;
  return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, permissions: new Set(ROLE_PERMISSIONS[u.role]) };
}

export async function getSession(): Promise<SessionUser | null> {
  return userFromId(verifySessionToken(cookies().get(COOKIE)?.value));
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect('/admin/login/');
  return u;
}

export const can = (u: SessionUser | null | undefined, p: Permission) => !!u && u.permissions.has(p);

export function assertCan(u: SessionUser | null, p: Permission): asserts u is SessionUser {
  if (!u) throw new DomainError('UNAUTHENTICATED', 'Vui lòng đăng nhập', 401);
  if (!u.permissions.has(p)) throw new DomainError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này', 403);
}

/** Dùng trong server action / page: yêu cầu đăng nhập + quyền, ném lỗi 403 nếu thiếu. */
export async function requirePermission(p: Permission): Promise<SessionUser> {
  const u = await requireUser();
  if (!u.permissions.has(p)) {
    await prisma.auditLog.create({ data: { userId: u.id, action: 'ACCESS_DENIED', entityType: 'Permission', entityId: p } });
    redirect(`/admin/khong-co-quyen/?q=${encodeURIComponent(p)}`);
  }
  return u;
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
