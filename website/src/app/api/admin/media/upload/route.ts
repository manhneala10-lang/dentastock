import { NextResponse } from 'next/server';
import { can, getSession } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ALLOWED_IMAGE, MAX_UPLOAD, imageSize, storeFile } from '@/lib/storage';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const u = await getSession();
  if (!u || !can(u, 'media.manage')) return NextResponse.json({ message: 'Không có quyền' }, { status: 403 });
  const fd = await req.formData();
  const file = fd.get('file');
  if (!(file instanceof File)) return NextResponse.json({ message: 'Thiếu tệp' }, { status: 400 });
  if (!ALLOWED_IMAGE.includes(file.type)) return NextResponse.json({ message: 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF' }, { status: 400 });
  if (file.size > MAX_UPLOAD) return NextResponse.json({ message: 'Ảnh tối đa 8MB' }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const dim = imageSize(buf);
  const url = await storeFile(buf, file.name || 'anh.jpg', file.type);
  const parentId = String(fd.get('parentId') ?? '') || null;
  const parent = parentId ? await prisma.media.findUnique({ where: { id: parentId } }) : null;
  const m = await prisma.media.create({
    data: {
      url, filename: file.name || 'anh', mimeType: file.type, width: dim?.width, height: dim?.height, sizeBytes: file.size,
      alt: String(fd.get('alt') ?? '') || parent?.alt || '', parentId, ratio: String(fd.get('ratio') ?? '') || null,
      usageRights: String(fd.get('usageRights') ?? '') || parent?.usageRights || null, createdById: u.id,
    },
  });
  await audit(u.id, 'MEDIA_UPLOAD', 'Media', m.id, { url, ratio: m.ratio });
  return NextResponse.json(m, { status: 201 });
}
