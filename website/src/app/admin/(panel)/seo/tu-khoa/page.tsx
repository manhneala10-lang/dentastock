import type { SearchIntent } from '@prisma/client';
import { can, requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Flash } from '@/components/admin/Flash';
import { keywordAction } from '../actions';

export const metadata = { title: 'Từ khóa' };
const INTENT: Record<SearchIntent, string> = { INFORMATIONAL: 'Thông tin', COMMERCIAL: 'Thương mại', TRANSACTIONAL: 'Giao dịch', NAVIGATIONAL: 'Điều hướng', LOCAL: 'Địa phương' };

export default async function Keywords({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requirePermission('seo.view');
  const manage = can(u, 'seo.manage');
  const kws = await prisma.keyword.findMany({ orderBy: [{ cluster: 'asc' }, { priority: 'asc' }] });
  // Phát hiện trùng ý định: cùng cụm + ý định nhưng trỏ tới nhiều URL khác nhau
  const groups = new Map<string, Set<string>>();
  for (const k of kws) if (k.targetPath) groups.set(`${k.cluster}|${k.intent}`, (groups.get(`${k.cluster}|${k.intent}`) ?? new Set()).add(k.targetPath));
  const conflicts = [...groups].filter(([, s]) => s.size > 1);
  const fk = await prisma.content.groupBy({ by: ['focusKeyword'], where: { focusKeyword: { not: null }, livePath: { not: null } }, _count: true, having: { focusKeyword: { _count: { gt: 1 } } } });
  const Row = ({ k }: { k?: (typeof kws)[number] }) => (
    <form action={keywordAction} className="row" style={{ borderBottom: '1px solid #e1e7e2', padding: '6px 0' }}>
      <input type="hidden" name="id" value={k?.id ?? ''} />
      <input type="text" name="term" defaultValue={k?.term} placeholder="Từ khóa" style={{ width: 240 }} aria-label="Từ khóa" disabled={!manage} />
      <input type="text" name="cluster" defaultValue={k?.cluster} placeholder="Cụm" style={{ width: 120 }} aria-label="Cụm" disabled={!manage} />
      <select name="intent" defaultValue={k?.intent ?? 'COMMERCIAL'} style={{ width: 130 }} aria-label="Ý định" disabled={!manage}>{(Object.keys(INTENT) as SearchIntent[]).map((i) => <option key={i} value={i}>{INTENT[i]}</option>)}</select>
      <input type="text" name="location" defaultValue={k?.location ?? ''} placeholder="Địa phương" style={{ width: 110 }} aria-label="Địa phương" disabled={!manage} />
      <input type="text" name="targetPath" defaultValue={k?.targetPath ?? ''} placeholder="URL đích" style={{ width: 220 }} aria-label="URL đích" disabled={!manage} />
      <input type="number" name="priority" defaultValue={k?.priority ?? 2} min={1} max={3} style={{ width: 60 }} aria-label="Ưu tiên" disabled={!manage} />
      {manage && <button className="b sm primary" name="op" value="save">{k ? 'Lưu' : 'Thêm'}</button>}
      {manage && k && <button className="b sm danger" name="op" value="delete">Xóa</button>}
    </form>
  );
  return (
    <>
      <h1>Quản trị từ khóa</h1>
      <p className="sub">Theo cụm dịch vụ, ý định tìm kiếm, địa phương và URL đích. Ưu tiên 1 = cao.</p>
      <Flash sp={searchParams} />
      {(conflicts.length > 0 || fk.length > 0) && (
        <div className="flash warn">
          <strong>Có thể cạnh tranh nội bộ:</strong>
          <ul>
            {conflicts.map(([g, s]) => <li key={g}>Cụm/ý định {g.replace('|', ' / ')} trỏ tới {s.size} URL: {[...s].join(', ')}</li>)}
            {fk.map((f) => <li key={f.focusKeyword}>{f._count} nội dung cùng từ khóa chính “{f.focusKeyword}”</li>)}
          </ul>
        </div>
      )}
      <div className="panel" style={{ overflowX: 'auto' }}>
        {kws.map((k) => <Row key={k.id} k={k} />)}
        {manage && <><h2 style={{ marginTop: 14 }}>Thêm từ khóa</h2><Row /></>}
      </div>
    </>
  );
}
