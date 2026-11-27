import { DomainError } from '../../lib/errors';
import { startOfDay } from '../../lib/format';

export interface LotStock {
  lotId: string;
  lotNo: string;
  expiryDate: Date | null;
  available: number;
  status: 'ACTIVE' | 'QUARANTINE' | 'RECALLED' | 'EXPIRED';
}
export interface Allocation {
  lotId: string;
  lotNo: string;
  expiryDate: Date | null;
  qty: number;
}

/** Lô có được phép xuất không (FR-C05: chặn tuyệt đối hết hạn, cách ly, thu hồi). */
export function lotBlockedReason(lot: Pick<LotStock, 'expiryDate' | 'status'>, today: Date): string | null {
  if (lot.status === 'RECALLED') return 'Lô đang bị thu hồi';
  if (lot.status === 'QUARANTINE') return 'Lô đang cách ly';
  if (lot.status === 'EXPIRED') return 'Lô đã hết hạn';
  if (lot.expiryDate && startOfDay(lot.expiryDate) < startOfDay(today)) return 'Lô đã hết hạn';
  return null;
}

/** Phân bổ số lượng vào các lô hết hạn sớm nhất còn tồn (FEFO). */
export function allocateFefo(lots: LotStock[], qty: number, today = new Date()): Allocation[] {
  const usable = lots
    .filter((l) => l.available > 0 && !lotBlockedReason(l, today))
    .sort((a, b) => {
      const ea = a.expiryDate ? a.expiryDate.getTime() : Number.MAX_SAFE_INTEGER;
      const eb = b.expiryDate ? b.expiryDate.getTime() : Number.MAX_SAFE_INTEGER;
      return ea - eb || a.lotNo.localeCompare(b.lotNo);
    });
  const total = usable.reduce((s, l) => s + l.available, 0);
  if (total + 1e-9 < qty) {
    throw new DomainError('INSUFFICIENT_STOCK', `Tồn khả dụng không đủ: cần ${qty}, còn ${total}`, 422, { need: qty, available: total });
  }
  const out: Allocation[] = [];
  let remaining = qty;
  for (const l of usable) {
    if (remaining <= 1e-9) break;
    const take = Math.min(l.available, remaining);
    out.push({ lotId: l.lotId, lotNo: l.lotNo, expiryDate: l.expiryDate, qty: Math.round(take * 1000) / 1000 });
    remaining = Math.round((remaining - take) * 1000) / 1000;
  }
  return out;
}
