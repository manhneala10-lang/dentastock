/** Bộ so khớp chuyển hướng — thuần, chạy được ở Edge (middleware) và Node. */
export interface RedirectRule {
  from: string; // đường dẫn chuẩn hóa có "/" cuối
  to: string | null;
  status: number; // 301 | 302 | 410
  prefix: boolean;
}
export interface RedirectMap {
  exact: Record<string, RedirectRule>;
  prefixes: RedirectRule[]; // sắp xếp dài → ngắn
}

export function buildMap(rules: RedirectRule[]): RedirectMap {
  const exact: Record<string, RedirectRule> = {};
  const prefixes: RedirectRule[] = [];
  for (const r of rules) {
    if (r.prefix) prefixes.push(r);
    else exact[r.from] = r;
  }
  prefixes.sort((a, b) => b.from.length - a.from.length);
  return { exact, prefixes };
}

export function normalizeIncoming(pathname: string): string {
  let p = pathname;
  try {
    p = decodeURIComponent(p);
  } catch {}
  p = p.toLowerCase();
  if (!p.endsWith('/')) p += '/';
  return p.replace(/\/{2,}/g, '/');
}

/** Trả về đích + mã trạng thái, theo dõi chuỗi tối đa 5 bước để tránh vòng lặp. */
export function resolveRedirect(map: RedirectMap, pathname: string): { to: string | null; status: number } | null {
  let p = normalizeIncoming(pathname);
  let hit: { to: string | null; status: number } | null = null;
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const r = map.exact[p] ?? map.prefixes.find((x) => p.startsWith(x.from));
    if (!r || seen.has(p)) break;
    seen.add(p);
    if (r.status === 410 || !r.to) return { to: null, status: 410 };
    hit = { to: r.to, status: r.status };
    if (/^https?:\/\//.test(r.to)) break;
    p = normalizeIncoming(r.to.split('?')[0].split('#')[0]);
  }
  return hit;
}
