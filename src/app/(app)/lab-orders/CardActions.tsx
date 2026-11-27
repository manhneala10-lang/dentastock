'use client';
import { useState } from 'react';
import { useFormState } from 'react-dom';
import { transitionAction } from './actions';

export function CardActions({ id, options }: { id: string; options: { to: string; label: string; needsNote: boolean }[] }) {
  const [state, action] = useFormState(transitionAction, undefined);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  if (!options.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {state?.error && <span className="small t-red" role="alert">{state.error}</span>}
      {noteFor ? (
        <form action={action} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={noteFor} />
          <input className="cell" name="note" required autoFocus aria-label="Lý do / ghi chú" placeholder="Lý do / ghi chú (bắt buộc)" />
          <div style={{ display: 'flex', gap: 6 }}><button className="btn sm pri" type="submit">Xác nhận</button><button className="btn sm" type="button" onClick={() => setNoteFor(null)}>Bỏ</button></div>
        </form>
      ) : (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {options.map((o) => o.needsNote ? (
            <button key={o.to} className="btn sm" type="button" onClick={() => setNoteFor(o.to)}>{o.label}</button>
          ) : (
            <form key={o.to} action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={o.to} /><button className="btn sm" type="submit">{o.label}</button></form>
          ))}
        </div>
      )}
    </div>
  );
}
