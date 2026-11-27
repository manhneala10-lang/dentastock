'use client';
import { useFormState, useFormStatus } from 'react-dom';
import { lookupAction } from './actions';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-gold" type="submit" disabled={pending} style={{ marginTop: 12 }}>
      {pending ? 'Đang tra cứu…' : 'Tra cứu bảo hành'}
    </button>
  );
}

export function WarrantyForm({ hotline }: { hotline: string }) {
  const [state, action] = useFormState(lookupAction, null);
  return (
    <form action={action} className="form-card" style={{ marginTop: 0, padding: 20 }}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="w-code" className="sr-only">Mã thẻ bảo hành</label>
          <input id="w-code" name="code" placeholder="Mã thẻ bảo hành" required maxLength={30} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="w-l4" className="sr-only">4 số cuối điện thoại</label>
          <input id="w-l4" name="last4" placeholder="4 số cuối điện thoại" inputMode="numeric" maxLength={4} required />
        </div>
      </div>
      <Submit />
      <div aria-live="polite">
        {state?.kind === 'invalid' && <div className="form-alert err">{state.message}</div>}
        {state?.kind === 'not_connected' && (
          <div className="form-alert err">
            Tra cứu trực tuyến chưa được kết nối với hệ thống quản lý bảo hành của phòng khám. Vui lòng gọi <a href={`tel:${hotline}`}><strong>{hotline}</strong></a> để được kiểm tra.
          </div>
        )}
        {state?.kind === 'not_found' && <div className="form-alert err">Không tìm thấy thông tin khớp với mã và số điện thoại. Vui lòng kiểm tra lại hoặc gọi hotline.</div>}
        {state?.kind === 'error' && <div className="form-alert err">{state.message}. Vui lòng gọi hotline {hotline}.</div>}
        {state?.kind === 'found' && (
          <table className="price-table" style={{ marginTop: 14 }}>
            <thead>
              <tr><th>Dịch vụ</th><th>Răng</th><th>Hiệu lực</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {state.items.map((i, k) => (
                <tr key={k}><td>{i.service}</td><td>{i.teeth}</td><td>{i.start_date} → {i.end_date}</td><td>{i.status}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </form>
  );
}
