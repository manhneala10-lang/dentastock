import { I } from './Icons';
import { switchBranch, logoutAction } from '@/app/actions';

export function Topbar(props: { branches: { id: string; code: string; name: string }[]; branchId: string; userName: string; roleName: string; unread: number }) {
  const initials = props.roleName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <header className="topbar">
      <form action={switchBranch} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#475467' }}>
          Chi nhánh
          <select name="branchId" className="sel" defaultValue={props.branchId}>
            {props.branches.map((b) => (
              <option key={b.id} value={b.id}>{`${b.code} – ${b.name}`}</option>
            ))}
          </select>
        </label>
        <button className="btn sm" type="submit">Đổi</button>
      </form>
      <form action="/stock" style={{ flex: '1 1 280px', display: 'flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '0 12px', border: '1px solid #D0D5DD', borderRadius: 8, background: '#F9FAFB' }}>
        {I.search}
        <input name="q" aria-label="Tìm kiếm" placeholder="Tìm vật tư, serial, số lô, đơn Labo…" style={{ flex: 1, border: 0, background: 'transparent', font: '14px Inter, sans-serif', outline: 'none', minWidth: 0 }} />
        <span style={{ fontSize: 12, color: '#475467', border: '1px solid #D0D5DD', borderRadius: 4, padding: '1px 6px' }}>Ctrl K</span>
      </form>
      <button aria-label={`Thông báo (${props.unread} chưa đọc)`} className="icon-btn" style={{ position: 'relative' }}>
        {I.bell}
        {props.unread > 0 && <span className="badge b-red" style={{ position: 'absolute', top: -6, right: -6 }}>{props.unread}</span>}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="avatar">{initials}</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
          <span className="strong">{props.userName}</span>
          <span className="muted">{props.roleName}</span>
        </div>
        <form action={logoutAction}><button className="btn sm" type="submit">Đăng xuất</button></form>
      </div>
    </header>
  );
}
