export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}
/** Chuẩn hóa đường dẫn: bắt đầu và kết thúc bằng "/" */
export function normPath(p: string): string {
  let s = p.trim();
  try {
    if (/^https?:\/\//.test(s)) s = new URL(s).pathname;
  } catch {}
  s = s.split('#')[0].split('?')[0];
  if (!s.startsWith('/')) s = '/' + s;
  if (!s.endsWith('/')) s += '/';
  return s.replace(/\/{2,}/g, '/');
}
