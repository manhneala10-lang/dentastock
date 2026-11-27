export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = typeof sp.ok === 'string' ? sp.ok : null;
  const err = typeof sp.err === 'string' ? sp.err : null;
  return (
    <>
      {ok && <div className="flash ok" role="status">{ok}</div>}
      {err && <div className="flash err" role="alert">{err}</div>}
    </>
  );
}
