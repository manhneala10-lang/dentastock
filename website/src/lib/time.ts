/** Tiện ích thời gian theo múi giờ Asia/Ho_Chi_Minh (UTC+7, không có giờ mùa hè). */
export const TZ = 'Asia/Ho_Chi_Minh';
const OFFSET_MS = 7 * 3600_000;

/** Ngày lịch (YYYY-MM-DD) tại Việt Nam cho một thời điểm. */
export function vnDate(d: Date = new Date()): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}
/** Giờ:phút tại Việt Nam. */
export function vnTime(d: Date = new Date()): { h: number; m: number } {
  const x = new Date(d.getTime() + OFFSET_MS);
  return { h: x.getUTCHours(), m: x.getUTCMinutes() };
}
/** Thời điểm UTC ứng với YYYY-MM-DD HH:mm giờ Việt Nam. */
export function vnToUtc(date: string, hhmm = '00:00'): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.parse(`${date}T00:00:00Z`) - OFFSET_MS + (h * 60 + m) * 60_000);
}
/** Đối tượng Date (UTC 00:00) dùng cho cột @db.Date */
export const dateOnly = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
export const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(new Date(d));
}
export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, dateStyle: 'short' }).format(new Date(d));
}
/** Giá trị cho input datetime-local theo giờ VN */
export function toVnInput(d: Date | null | undefined): string {
  if (!d) return '';
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 16);
}
export function fromVnInput(v: string): Date | null {
  if (!v) return null;
  const [date, time] = v.split('T');
  return vnToUtc(date, time ?? '00:00');
}
