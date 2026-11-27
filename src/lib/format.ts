/** Định dạng hiển thị theo NFR-10: số `1.234.567 đ`, ngày `dd/MM/yyyy`. */
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
export const fmtNum = (n: number | string | { toString(): string } | null | undefined) =>
  n === null || n === undefined ? '' : nf.format(Number(n.toString()));
export const fmtVnd = (n: number | bigint | null | undefined) =>
  n === null || n === undefined ? '' : `${nf.format(Number(n))} đ`;
const pad = (x: number) => String(x).padStart(2, '0');
export const fmtDate = (d: Date | null | undefined) =>
  d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '';
export const fmtDayMonth = (d: Date | null | undefined) => (d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : '');
export const fmtDayMonthTime = (d: Date | null | undefined) =>
  d ? `${fmtDayMonth(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
/** Phân tích `dd/MM/yyyy` hoặc `yyyy-MM-dd`. */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const t = s.trim();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return null;
}
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (a: Date, b: Date) =>
  Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000);
/** "Nguyễn Văn An" → "N.V.A" (cổng Labo và danh sách không lộ tên đầy đủ). */
export const initials = (fullName: string) =>
  fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join('.');
