import { NextResponse, type NextRequest } from 'next/server';
import { buildMap, resolveRedirect, type RedirectMap, type RedirectRule } from '@/lib/seo/redirects';

let cache: { map: RedirectMap; at: number } | null = null;
const TTL = 60_000;

async function getMap(req: NextRequest): Promise<RedirectMap | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.map;
  try {
    const res = await fetch(new URL('/api/internal/redirects', req.nextUrl.origin), { headers: { 'x-internal': '1' } });
    if (!res.ok) return cache?.map ?? null;
    const rules = (await res.json()) as RedirectRule[];
    cache = { map: buildMap(rules), at: Date.now() };
    return cache.map;
  } catch {
    return cache?.map ?? null;
  }
}

const GONE_HTML = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Nội dung đã được gỡ bỏ</title><body style="font-family:system-ui;padding:48px;max-width:640px;margin:auto"><h1>Nội dung đã được gỡ bỏ</h1><p>Trang này không còn tồn tại. Vui lòng về <a href="/">trang chủ Nha khoa Đức Hậu</a> hoặc gọi 0989 578 325.</p></body></html>`;

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const indexable = process.env.SITE_ENV === 'production';
  const finalize = (res: NextResponse) => {
    if (!indexable || pathname.startsWith('/admin') || pathname.startsWith('/preview')) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  };

  const skip = pathname.startsWith('/admin') || pathname.startsWith('/api') || pathname.startsWith('/preview') || pathname === '/';
  if (!skip) {
    const map = await getMap(req);
    const hit = map && resolveRedirect(map, pathname);
    if (hit) {
      if (hit.status === 410) return finalize(new NextResponse(GONE_HTML, { status: 410, headers: { 'content-type': 'text/html; charset=utf-8' } }));
      const url = /^https?:\/\//.test(hit.to!) ? new URL(hit.to!) : new URL(hit.to!, req.nextUrl.origin);
      if (!/^https?:\/\//.test(hit.to!)) url.search = req.nextUrl.search; // giữ UTM
      return finalize(NextResponse.redirect(url, hit.status === 302 ? 302 : 301));
    }
  }
  return finalize(NextResponse.next());
}

export const config = {
  matcher: ['/((?!_next/|images/|uploads/|wp-content/|fonts/|favicon|logo|.*\\.(?:png|jpg|jpeg|webp|svg|ico|css|js|woff2?)$).*)'],
};
