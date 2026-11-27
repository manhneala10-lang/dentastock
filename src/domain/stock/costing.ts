/**
 * Giá vốn bình quân gia quyền di động theo vật tư × chi nhánh (FR-F01).
 * Tiền là số nguyên VND; số lượng có tối đa 3 chữ số thập phân.
 */
export interface CostState {
  qty: number; // số lượng theo đơn vị cơ sở
  value: number; // tổng giá trị VND
}

export function avgCost(s: CostState): number {
  return s.qty > 0 ? Math.round(s.value / s.qty) : 0;
}

/** Nhập: P_BQ mới = (Q_tồn × P_BQ cũ + Q_nhập × P_nhập) / (Q_tồn + Q_nhập). */
export function applyReceipt(s: CostState, inQty: number, inValue: number): CostState & { avgCost: number } {
  if (inQty <= 0) throw new Error('inQty must be > 0');
  const qty = round3(s.qty + inQty);
  const value = s.value + inValue;
  return { qty, value, avgCost: qty > 0 ? Math.round(value / qty) : 0 };
}

/** Xuất: lấy giá BQ hiện tại; nếu xuất hết thì lấy toàn bộ giá trị còn lại (tránh lệch làm tròn). */
export function applyIssue(s: CostState, outQty: number): CostState & { unitCost: number; outValue: number } {
  const unitCost = avgCost(s);
  const qty = round3(s.qty - outQty);
  const outValue = qty <= 0 ? s.value : Math.round(outQty * unitCost);
  const value = s.value - outValue;
  return { qty, value, unitCost, outValue };
}

/** Giá vốn đơn vị cơ sở của một dòng nhập: (qty × đơn giá − chiết khấu) / baseQty. VAT không vào giá vốn. */
export function receiptLineValue(qty: number, unitPrice: number, discount = 0): number {
  return Math.round(qty * unitPrice) - discount;
}

export const round3 = (n: number) => Math.round(n * 1000) / 1000;
