/** Số chứng từ `{PREFIX}-{BRANCH}-{YYMM}-{seq 4 số}` (SRS 3.3). */
export const DOC_PREFIX = {
  RECEIPT: 'NK',
  PURCHASE_RETURN: 'TL',
  ISSUE_CASE: 'XC',
  ISSUE_INTERNAL: 'XN',
  SCRAP: 'XH',
  TRANSFER_OUT: 'CK',
  TRANSFER_IN: 'CK',
  STOCKTAKE: 'KK',
  ADJUSTMENT: 'DC',
  OPENING: 'DK',
  PO: 'PO',
  LAB: 'LB',
} as const;
export type DocPrefixKey = keyof typeof DOC_PREFIX;

export function yymm(d: Date): string {
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function sequenceKey(prefix: string, branchCode: string, d: Date) {
  return `${prefix}-${branchCode}-${yymm(d)}`;
}
export function formatDocNo(prefix: string, branchCode: string, d: Date, seq: number): string {
  return `${sequenceKey(prefix, branchCode, d)}-${String(seq).padStart(4, '0')}`;
}
