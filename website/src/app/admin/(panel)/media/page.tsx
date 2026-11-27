import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { guarded, str } from '@/lib/admin';
import { audit } from '@/lib/audit';
import { Flash } from '@/components/admin/Flash';
import { Cropper, UploadForm } from '@/components/admin/MediaManager';

export const metadata = { title: 'Thư viện ảnh' };

async function updateAlt(fd: FormData) {
  'use server';
  await guarded('/admin/media/', async () => {
    const u = await requirePermission('media.manage');
    const id = str(fd, 'id');
    await prisma.media.update({ where: { id }, data: { alt: str(fd, 'alt'), usageRights: str(fd, 'usageRights') || null } });
    await audit(u.id, 'MEDIA_UPDATE', 'Media', id);
    revalidatePath('/admin/media/');
    return { msg: 'Đã cập nhật mô tả ảnh' };
  });
}

export default async function MediaPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requirePermission('media.manage');
  const q = searchParams.q ?? '';
  const items = await prisma.media.findMany({
    where: q ? { OR: [{ alt: { contains: q, mode: 'insensitive' } }, { filename: { contains: q, mode: 'insensitive' } }] } : {},
    orderBy: { createdAt: 'desc' }, take: 120,
  });
  const missingAlt = items.filter((m) => !m.alt.trim()).length;
  return (
    <>
      <h1>Thư viện ảnh</h1>
      <p className="sub">Ảnh khách hàng chỉ dùng khi có văn bản đồng ý — ghi rõ ở trường “Quyền sử dụng”. {missingAlt > 0 && <span className="pill amber">{missingAlt} ảnh thiếu alt</span>}</p>
      <Flash sp={searchParams} />
      <div className="panel"><UploadForm /></div>
      <form className="filters" method="get"><input type="search" name="q" defaultValue={q} placeholder="Tìm ảnh…" aria-label="Tìm ảnh" /><button className="b">Tìm</button></form>
      <div className="media-grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
        {items.map((m) => (
          <figure key={m.id}>
            <img src={m.url} alt={m.alt} />
            <figcaption>
              <div className="small muted">{m.width}×{m.height}{m.ratio ? ` · cắt ${m.ratio}` : ''} · {m.filename}</div>
              <form action={updateAlt} style={{ display: 'grid', gap: 4, marginTop: 4 }}>
                <input type="hidden" name="id" value={m.id} />
                <input type="text" name="alt" defaultValue={m.alt} placeholder="Alt text" aria-label="Alt text" />
                <input type="text" name="usageRights" defaultValue={m.usageRights ?? ''} placeholder="Quyền sử dụng" aria-label="Quyền sử dụng" />
                <div className="row"><button className="b sm">Lưu</button><Cropper id={m.id} url={m.url} alt={m.alt} /><a className="b sm" href={m.url} target="_blank" rel="noopener">Mở</a></div>
              </form>
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
