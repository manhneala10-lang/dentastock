import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Bản đồ chuyển hướng cho middleware (không chứa dữ liệu nhạy cảm). */
export async function GET() {
  const rows = await prisma.redirect.findMany({ select: { fromPath: true, toPath: true, statusCode: true, match: true } });
  return NextResponse.json(
    rows.map((r) => ({ from: r.fromPath, to: r.toPath, status: r.statusCode, prefix: r.match === 'PREFIX' })),
    { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } },
  );
}
