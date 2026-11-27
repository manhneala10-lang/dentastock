import { redirect } from 'next/navigation';
import '../admin.css';
import { authenticate, getSession, startSession } from '@/lib/auth';
import { isDomainError } from '@/lib/errors';
import { hashIp, rateLimit } from '@/lib/ratelimit';
import { clientIp } from '@/lib/request';

export const metadata = { title: 'Đăng nhập quản trị', robots: { index: false, follow: false } };

async function loginAction(fd: FormData) {
  'use server';
  const email = String(fd.get('email') ?? '');
  const password = String(fd.get('password') ?? '');
  const next = String(fd.get('next') ?? '/admin/');
  if (!(await rateLimit(`login:${hashIp(clientIp())}`, 20, 900))) redirect('/admin/login/?err=' + encodeURIComponent('Quá nhiều lần thử, vui lòng đợi 15 phút'));
  let ok = false;
  try {
    const u = await authenticate(email, password);
    await startSession(u.id);
    ok = true;
  } catch (e) {
    if (!isDomainError(e)) throw e;
    redirect('/admin/login/?err=' + encodeURIComponent(e.message));
  }
  if (ok) redirect(next.startsWith('/admin') ? next : '/admin/');
}

export default async function Login({ searchParams }: { searchParams: { err?: string; next?: string } }) {
  if (await getSession()) redirect('/admin/');
  return (
    <div className="login-wrap">
      <form action={loginAction} className="login-card adm" style={{ display: 'block', minHeight: 0 }}>
        <h1 style={{ marginBottom: 4 }}>Nha khoa Đức Hậu</h1>
        <p className="sub">Đăng nhập khu vực quản trị</p>
        {searchParams.err && <div className="flash err">{searchParams.err}</div>}
        <input type="hidden" name="next" value={searchParams.next ?? '/admin/'} />
        <div className="f">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div className="f">
          <label htmlFor="password">Mật khẩu</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button className="b primary" type="submit" style={{ width: '100%', justifyContent: 'center', height: 40 }}>
          Đăng nhập
        </button>
      </form>
    </div>
  );
}
