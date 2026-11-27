'use client';
import { useFormState } from 'react-dom';
import { loginAction } from '../actions';

export default function LoginPage() {
  const [state, action] = useFormState(loginAction, undefined);
  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <form action={action} className="card" style={{ width: '100%', maxWidth: 400, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-logo" aria-hidden="true" />
          <div><div style={{ fontWeight: 700, fontSize: 18 }}>DentaStock</div><div className="small muted">Kho vật tư &amp; Labo</div></div>
        </div>
        <h1 style={{ fontSize: 22 }}>Đăng nhập</h1>
        {state?.error && <div className="alert red" role="alert">{state.error}</div>}
        <label className="fld">Email<input className="inp" name="email" type="email" autoComplete="username" required /></label>
        <label className="fld">Mật khẩu<input className="inp" name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn pri" type="submit">Đăng nhập</button>
      </form>
    </main>
  );
}
