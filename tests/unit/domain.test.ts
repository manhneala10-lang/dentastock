import { describe, expect, it } from 'vitest';
import { applyIssue, applyReceipt, avgCost } from '@/domain/stock/costing';
import { allocateFefo, lotBlockedReason } from '@/domain/stock/fefo';
import { parseGs1 } from '@/domain/barcode/gs1';
import { formatDocNo } from '@/domain/stock/numbering';
import { assertTransition, allowedTransitions } from '@/domain/lab/stateMachine';
import { labRisk } from '@/domain/lab/risk';
import { DomainError } from '@/lib/errors';

const d = (s: string) => new Date(s);

describe('FR-F01 giá vốn bình quân', () => {
  it('AC FR-B01-AC2: tồn 100 @10.000, nhập 100 @12.000 → BQ 11.000', () => {
    const r = applyReceipt({ qty: 100, value: 1_000_000 }, 100, 1_200_000);
    expect(r.avgCost).toBe(11_000);
  });
  it('FR-A02: 2 hộp × 50 cái @500.000 → 10.000 đ/cái', () => {
    const r = applyReceipt({ qty: 0, value: 0 }, 100, 2 * 500_000);
    expect(r).toMatchObject({ qty: 100, avgCost: 10_000 });
  });
  it('xuất hết lấy toàn bộ giá trị còn lại, không lệch làm tròn', () => {
    const r = applyIssue({ qty: 3, value: 100 }, 3);
    expect(r.value).toBe(0);
    expect(r.outValue).toBe(100);
    expect(avgCost({ qty: 3, value: 100 })).toBe(33);
  });
});

describe('FR-C05 FEFO', () => {
  const today = d('2026-11-27');
  const lots = [
    { lotId: 'B', lotNo: 'B', expiryDate: d('2027-06-30'), available: 10, status: 'ACTIVE' as const },
    { lotId: 'A', lotNo: 'A', expiryDate: d('2027-01-31'), available: 3, status: 'ACTIVE' as const },
    { lotId: 'X', lotNo: 'X', expiryDate: d('2026-11-01'), available: 50, status: 'ACTIVE' as const },
    { lotId: 'R', lotNo: 'R', expiryDate: d('2026-12-01'), available: 50, status: 'RECALLED' as const },
  ];
  it('AC: A còn 3, B còn 10, xuất 5 → 3 từ A + 2 từ B (bỏ qua lô hết hạn, thu hồi)', () => {
    expect(allocateFefo(lots, 5, today).map((a) => [a.lotId, a.qty])).toEqual([['A', 3], ['B', 2]]);
  });
  it('không đủ tồn → INSUFFICIENT_STOCK', () => {
    expect(() => allocateFefo(lots, 20, today)).toThrow(DomainError);
  });
  it('TC-06 lô hết hạn / cách ly bị chặn', () => {
    expect(lotBlockedReason({ expiryDate: d('2026-11-26'), status: 'ACTIVE' }, today)).toBe('Lô đã hết hạn');
    expect(lotBlockedReason({ expiryDate: null, status: 'QUARANTINE' }, today)).toBe('Lô đang cách ly');
    expect(lotBlockedReason({ expiryDate: d('2026-11-27'), status: 'ACTIVE' }, today)).toBeNull();
  });
});

describe('FR-B04 / TC-21 GS1', () => {
  it('chuỗi mẫu trong SRS', () => {
    const r = parseGs1('(01)08712345678906(17)271231(10)LOT88(21)SN0001')!;
    expect(r.gtin).toBe('08712345678906');
    expect(r.lot).toBe('LOT88');
    expect(r.serial).toBe('SN0001');
    expect([r.expiry!.getFullYear(), r.expiry!.getMonth() + 1, r.expiry!.getDate()]).toEqual([2027, 12, 31]);
  });
  it('dạng thô có FNC1', () => {
    const r = parseGs1('010871234567890617271231' + '10LOT88\x1d21SN0001')!;
    expect(r).toMatchObject({ gtin: '08712345678906', lot: 'LOT88', serial: 'SN0001' });
  });
  it('mã thường → null', () => expect(parseGs1('VT-IMP-0003')).toBeNull());
});

describe('Số chứng từ', () => {
  it('NK-CN01-2611-0001', () => expect(formatDocNo('NK', 'CN01', d('2026-11-27'), 1)).toBe('NK-CN01-2611-0001'));
});

describe('SRS 5.2 máy trạng thái Labo', () => {
  it('TC-14 DRAFT → DELIVERED bị từ chối', () => {
    expect(() => assertTransition('DRAFT', 'DELIVERED', 'STAFF')).toThrow(/Không thể chuyển/);
  });
  it('Labo không được tự duyệt QC', () => {
    expect(() => assertTransition('DELIVERED', 'ACCEPTED', 'LAB')).toThrow();
    expect(() => assertTransition('DELIVERED', 'ACCEPTED', 'STAFF')).not.toThrow();
  });
  it('hủy bắt buộc lý do', () => {
    expect(() => assertTransition('SENT', 'CANCELLED', 'STAFF')).toThrow(/lý do/);
    expect(() => assertTransition('SENT', 'CANCELLED', 'STAFF', { note: 'Khách đổi ý' })).not.toThrow();
  });
  it('đơn không thử sườn không có bước TRY_IN', () => {
    expect(allowedTransitions('IN_PRODUCTION', 'STAFF', { hasTryIn: false }).map((t) => t.to)).toEqual(['FINISHING']);
  });
});

describe('FR-E04 cảnh báo Labo', () => {
  const now = d('2026-12-09T08:00:00');
  it('AC: hạn 10/12, hẹn gắn 11/12 09:00, ngày 09/12 08:00 còn IN_PRODUCTION → đỏ', () => {
    expect(labRisk({ status: 'IN_PRODUCTION', dueDate: d('2026-12-10T17:00:00'), appointmentAt: d('2026-12-11T09:00:00') }, now).level).toBe('RED');
  });
  it('quá hạn chưa giao → đỏ', () => {
    expect(labRisk({ status: 'FINISHING', dueDate: d('2026-12-08T17:00:00'), appointmentAt: d('2026-12-20T09:00:00') }, now).label).toMatch(/Quá hạn/);
  });
  it('còn 1 ngày chưa hoàn thiện → vàng', () => {
    expect(labRisk({ status: 'IN_PRODUCTION', dueDate: d('2026-12-10T08:00:00'), appointmentAt: d('2026-12-20T09:00:00') }, now).level).toBe('AMBER');
  });
  it('đã QC đạt → không cảnh báo', () => {
    expect(labRisk({ status: 'ACCEPTED', dueDate: d('2026-12-01'), appointmentAt: d('2026-12-09T10:00:00') }, now).level).toBe('NONE');
  });
});
