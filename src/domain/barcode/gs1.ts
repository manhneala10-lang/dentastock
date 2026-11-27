/**
 * Phân tích chuỗi GS1 dạng có ngoặc `(01)…(17)YYMMDD(10)…(21)…` hoặc dạng thô với ký tự FNC1 (\x1d) (FR-B04).
 */
export interface Gs1Result {
  gtin?: string;
  expiry?: Date;
  lot?: string;
  serial?: string;
}
const FIXED: Record<string, number> = { '01': 14, '17': 6, '11': 6 };

function yymmdd(s: string): Date {
  const yy = Number(s.slice(0, 2));
  const mm = Number(s.slice(2, 4));
  let dd = Number(s.slice(4, 6));
  const year = 2000 + yy;
  if (dd === 0) dd = new Date(year, mm, 0).getDate(); // ngày 00 = cuối tháng theo chuẩn GS1
  return new Date(year, mm - 1, dd);
}

export function parseGs1(raw: string): Gs1Result | null {
  const s = raw.trim();
  const pairs: [string, string][] = [];
  if (s.startsWith('(')) {
    const re = /\((\d{2,4})\)([^(]*)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) pairs.push([m[1]!, m[2]!]);
  } else if (/^\d{2}/.test(s) && (s.startsWith('01') || s.includes('\x1d'))) {
    let i = 0;
    while (i < s.length) {
      const ai = s.slice(i, i + 2);
      i += 2;
      const len = FIXED[ai];
      if (len) {
        pairs.push([ai, s.slice(i, i + len)]);
        i += len;
      } else {
        const end = s.indexOf('\x1d', i);
        const v = end === -1 ? s.slice(i) : s.slice(i, end);
        pairs.push([ai, v]);
        i = end === -1 ? s.length : end + 1;
      }
    }
  } else return null;
  const r: Gs1Result = {};
  for (const [ai, v] of pairs) {
    if (ai === '01') r.gtin = v;
    else if (ai === '17') r.expiry = yymmdd(v);
    else if (ai === '10') r.lot = v;
    else if (ai === '21') r.serial = v;
  }
  return r.gtin || r.lot || r.serial ? r : null;
}
