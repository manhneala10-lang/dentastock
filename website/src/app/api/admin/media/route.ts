import { NextResponse } from 'next/server';
import { can, getSession } from '@/lib/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const u = await getSession();
  if (!u || !(can(u, 'media.manage') || can(u, 'content.edit') || can(u, 'homepage.edit'))) return NextResponse.json({ message: 'Không có quyền' }, { status: 403 });
  const q = new URL(req.url).searchParams.get('q') ?? '';
  const rows = await prisma.media.findMany({
    where: q ? { OR: [{ filename: { contains: q, mode: 'insensitive' } }, { alt: { contains: q, mode: 'insensitive' } }] } : {},
    orderBy: { createdAt: 'desc' },
    take: 60,
    select: { id: true, url: true, alt: true, width: true, height: true, filename: true, ratio: true },
  });
  return NextResponse.json(rows);
}
