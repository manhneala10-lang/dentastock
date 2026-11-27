import type { LeadStatus } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { exportLeadsCsv } from '@/lib/leads';
import { isDomainError } from '@/lib/errors';
import { vnDate } from '@/lib/time';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const u = await getSession();
  const sp = new URL(req.url).searchParams;
  try {
    if (!u) return NextResponse.json({ message: 'Vui lòng đăng nhập' }, { status: 401 });
    const csv = await exportLeadsCsv(u, {
      q: sp.get('q') ?? undefined, status: (sp.get('status') as LeadStatus) || '', source: sp.get('source') ?? undefined,
      assignee: sp.get('assignee') ?? undefined, from: sp.get('from') ?? undefined, to: sp.get('to') ?? undefined, due: sp.get('due') === '1' ? '1' : '',
    });
    return new NextResponse(csv, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="khach-hang-${vnDate()}.csv"`, 'cache-control': 'no-store' },
    });
  } catch (e) {
    if (isDomainError(e)) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
