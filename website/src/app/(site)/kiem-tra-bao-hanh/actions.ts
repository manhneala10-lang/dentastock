'use server';
import { lookupWarranty, type WarrantyResult } from '@/lib/warranty';
import { hashIp, rateLimit } from '@/lib/ratelimit';
import { clientIp } from '@/lib/request';

export async function lookupAction(_: unknown, fd: FormData): Promise<WarrantyResult | { kind: 'invalid'; message: string } | null> {
  const code = String(fd.get('code') ?? '').trim().toUpperCase();
  const last4 = String(fd.get('last4') ?? '').trim();
  if (!/^[A-Z0-9-]{4,30}$/.test(code)) return { kind: 'invalid', message: 'Mã bảo hành gồm chữ và số (4–30 ký tự).' };
  if (!/^\d{4}$/.test(last4)) return { kind: 'invalid', message: 'Nhập đúng 4 số cuối điện thoại đã đăng ký.' };
  if (!(await rateLimit(`warranty:${hashIp(clientIp())}`, 10, 900))) return { kind: 'invalid', message: 'Bạn tra cứu quá nhiều lần, vui lòng thử lại sau 15 phút.' };
  return lookupWarranty(code, last4);
}
