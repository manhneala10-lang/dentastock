'use client';
import { useFormState } from 'react-dom';
import { decideAction } from './actions';

export function DecideForm({ id }: { id: string }) {
  const [state, action] = useFormState(decideAction, undefined);
  return (
    <form action={action} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <input type="hidden" name="id" value={id} />
      <input className="cell" name="reason" aria-label="Lý do từ chối" placeholder="Lý do (khi từ chối)" />
      <button className="btn sm pri" name="decision" value="approve" type="submit">Duyệt</button>
      <button className="btn sm" name="decision" value="reject" type="submit">Từ chối</button>
      {state?.error && <span className="small t-red" role="alert">{state.error}</span>}
    </form>
  );
}
