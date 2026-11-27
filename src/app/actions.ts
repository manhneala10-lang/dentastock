'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { login, logout, requireUser } from '@/server/auth';
import { DomainError } from '@/lib/errors';

export async function switchBranch(fd: FormData) {
  await requireUser();
  cookies().set('ds_branch', String(fd.get('branchId') ?? ''), { httpOnly: true, sameSite: 'lax', path: '/' });
  revalidatePath('/', 'layout');
}

export async function loginAction(_prev: { error?: string } | undefined, fd: FormData) {
  try {
    await login(String(fd.get('email') ?? ''), String(fd.get('password') ?? ''));
  } catch (e) {
    return { error: e instanceof DomainError ? e.message : 'Không đăng nhập được' };
  }
  redirect('/');
}

export async function logoutAction() {
  logout();
  redirect('/login');
}
