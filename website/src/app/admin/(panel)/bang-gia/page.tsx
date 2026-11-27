import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { bool, guarded, str } from '@/lib/admin';
import { audit } from '@/lib/audit';
import { DomainError } from '@/lib/errors';
import { Flash } from '@/components/admin/Flash';

export const metadata = { title: 'Bảng giá' };
const money = (v: string) => { const n = v.replace(/[^\d]/g, ''); return n ? Number(n) : null; };

async function saveItem(fd: FormData) {
  'use server';
  await guarded('/admin/bang-gia/', async () => {
    const u = await requirePermission('pricing.manage');
    const id = str(fd, 'id');
    if (str(fd, 'op') === 'delete') {
      await prisma.priceItem.delete({ where: { id } });
      await audit(u.id, 'PRICE_DELETE', 'PriceItem', id);
      revalidatePath('/bang-gia/');
      return { msg: 'Đã xóa' };
    }
    const data = {
      group: str(fd, 'group'), name: str(fd, 'name'), unit: str(fd, 'unit'), priceFrom: money(str(fd, 'priceFrom')), priceTo: money(str(fd, 'priceTo')),
      note: str(fd, 'note') || null, sortOrder: Number(str(fd, 'sortOrder') || 0), visible: bool(fd, 'visible'), verified: bool(fd, 'verified'),
    };
    if (!data.group || !data.name) throw new DomainError('VALIDATION', 'Cần nhóm và tên dịch vụ');
    if (data.priceFrom != null && data.priceTo != null && data.priceTo < data.priceFrom) throw new DomainError('VALIDATION', 'Giá đến phải ≥ giá từ');
    const row = id ? await prisma.priceItem.update({ where: { id }, data }) : await prisma.priceItem.create({ data });
    await audit(u.id, id ? 'PRICE_UPDATE' : 'PRICE_CREATE', 'PriceItem', row.id, data);
    revalidatePath('/bang-gia/');
    return { msg: 'Đã lưu bảng giá' };
  });
}

function Row({ p }: { p?: { id: string; group: string; name: string; unit: string; priceFrom: number | null; priceTo: number | null; note: string | null; sortOrder: number; visible: boolean; verified: boolean } }) {
  return (
    <form action={saveItem} className="row" style={{ alignItems: 'center', borderBottom: '1px solid #e1e7e2', padding: '8px 0' }}>
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <input type="text" name="group" defaultValue={p?.group} placeholder="Nhóm" style={{ width: 170 }} aria-label="Nhóm" />
      <input type="text" name="name" defaultValue={p?.name} placeholder="Dịch vụ" style={{ width: 230 }} aria-label="Dịch vụ" />
      <input type="text" name="unit" defaultValue={p?.unit} placeholder="Đơn vị" style={{ width: 90 }} aria-label="Đơn vị" />
      <input type="text" name="priceFrom" defaultValue={p?.priceFrom ?? ''} placeholder="Giá từ (đ)" style={{ width: 120 }} aria-label="Giá từ" />
      <input type="text" name="priceTo" defaultValue={p?.priceTo ?? ''} placeholder="Giá đến (đ)" style={{ width: 120 }} aria-label="Giá đến" />
      <input type="text" name="note" defaultValue={p?.note ?? ''} placeholder="Ghi chú" style={{ width: 160 }} aria-label="Ghi chú" />
      <input type="number" name="sortOrder" defaultValue={p?.sortOrder ?? 0} style={{ width: 64 }} aria-label="Thứ tự" />
      <label className="small"><input type="checkbox" name="visible" defaultChecked={p?.visible ?? true} /> Hiện</label>
      <label className="small"><input type="checkbox" name="verified" defaultChecked={p?.verified ?? false} /> Đã xác nhận</label>
      <button className="b sm primary" name="op" value="save">{p ? 'Lưu' : 'Thêm'}</button>
      {p && <button className="b sm danger" name="op" value="delete">Xóa</button>}
    </form>
  );
}

export default async function PricingAdmin({ searchParams }: { searchParams: Record<string, string> }) {
  await requirePermission('pricing.manage');
  const items = await prisma.priceItem.findMany({ orderBy: [{ sortOrder: 'asc' }] });
  return (
    <>
      <h1>Bảng giá</h1>
      <p className="sub">Để trống giá = hiển thị “Liên hệ”. Mục chưa “Đã xác nhận” sẽ kèm cảnh báo trên trang công khai.</p>
      <Flash sp={searchParams} />
      <div className="panel" style={{ overflowX: 'auto' }}>
        {items.map((p) => <Row key={p.id} p={p} />)}
        <h2 style={{ marginTop: 16 }}>Thêm mục</h2>
        <Row />
      </div>
    </>
  );
}
