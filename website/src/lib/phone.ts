/** Chuẩn hóa số điện thoại di động/cố định Việt Nam về dạng 0xxxxxxxxx. Trả null nếu không hợp lệ. */
export function normalizeVnPhone(input: string): string | null {
  let s = input.replace(/[\s.\-()]/g, '');
  if (s.startsWith('+84')) s = '0' + s.slice(3);
  else if (s.startsWith('84') && s.length === 11) s = '0' + s.slice(2);
  if (!/^0\d{9}$/.test(s)) return null;
  // Đầu số di động hợp lệ (3x,5x,7x,8x,9x) hoặc cố định 02x
  if (!/^0(3|5|7|8|9|2)\d{8}$/.test(s)) return null;
  return s;
}
export const maskPhone = (p: string) => (p.length >= 7 ? `${p.slice(0, 4)}***${p.slice(-3)}` : '***');
