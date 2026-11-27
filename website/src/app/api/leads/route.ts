import { NextResponse } from 'next/server';
import { checkFormToken, createLeadFromWebsite } from '@/lib/leads';
import { hashIp, rateLimit } from '@/lib/ratelimit';
import { clientIp } from '@/lib/request';
import { env } from '@/lib/env';
import { isDomainError } from '@/lib/errors';

export const dynamic = 'force-dynamic';

const fail = (status: number, message: string, fields?: Record<string, string>) => NextResponse.json({ message, fields }, { status });

async function verifyTurnstile(token: string, ip: string) {
  if (!env.turnstileSecret) return true;
  if (!token) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.turnstileSecret, response: token, remoteip: ip }),
    });
    return ((await r.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Dữ liệu gửi lên không hợp lệ');
  }
  if (JSON.stringify(body).length > 8000) return fail(413, 'Dữ liệu quá lớn');
  const ip = clientIp();
  const ipHash = hashIp(ip);

  // Chống spam: honeypot, token thời gian, giới hạn tần suất, Turnstile (nếu cấu hình)
  if (typeof body.website === 'string' && body.website.trim() !== '') return fail(400, 'Không gửi được yêu cầu. Vui lòng gọi hotline.');
  const tok = checkFormToken(typeof body.formToken === 'string' ? body.formToken : undefined);
  if (tok === 'too-fast') return fail(429, 'Bạn gửi hơi nhanh, vui lòng thử lại sau vài giây.');
  if (tok === 'invalid') return fail(400, 'Phiên biểu mẫu đã hết hạn. Vui lòng tải lại trang và gửi lại.');
  if (!(await rateLimit(`lead:ip:${ipHash}`, 6, 600))) return fail(429, 'Bạn đã gửi nhiều yêu cầu. Vui lòng thử lại sau ít phút hoặc gọi hotline 0989 578 325.');
  if (!(await verifyTurnstile(String(body.turnstileToken ?? ''), ip))) return fail(400, 'Xác minh chống spam chưa thành công, vui lòng thử lại.');

  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : undefined);
  try {
    const r = await createLeadFromWebsite(
      {
        fullName: str('fullName') ?? '',
        phone: str('phone') ?? '',
        serviceInterest: str('serviceInterest'),
        preferredDate: str('preferredDate'),
        message: str('message'),
        idempotencyKey: str('idempotencyKey'),
        utmSource: str('utmSource'),
        utmMedium: str('utmMedium'),
        utmCampaign: str('utmCampaign'),
        utmTerm: str('utmTerm'),
        utmContent: str('utmContent'),
        referrer: str('referrer'),
        landingPage: str('landingPage'),
      },
      { ipHash },
    );
    return NextResponse.json({ code: r.code, duplicate: r.duplicate, status: 'RECEIVED' }, { status: r.duplicate ? 200 : 201 });
  } catch (e) {
    if (isDomainError(e)) return fail(e.status, e.message, e.fields);
    console.error('lead create failed', (e as Error).message);
    return fail(500, 'Hệ thống đang bận. Vui lòng gọi hotline 0989 578 325.');
  }
}
