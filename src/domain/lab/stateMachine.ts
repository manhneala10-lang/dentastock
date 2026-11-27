import { DomainError } from '../../lib/errors';

export type LabStatus =
  | 'DRAFT' | 'SENT' | 'RECEIVED_BY_LAB' | 'IN_PRODUCTION' | 'TRY_IN' | 'RETURNED_FOR_ADJUST'
  | 'FINISHING' | 'DELIVERED' | 'QC_FAILED' | 'ACCEPTED' | 'SEATED' | 'CANCELLED';
export type ActorType = 'STAFF' | 'LAB';

/** Bảng chuyển trạng thái SRS 5.2. `actors`: ai được làm. */
export const LAB_TRANSITIONS: Record<LabStatus, { to: LabStatus; actors: ActorType[]; label: string }[]> = {
  DRAFT: [
    { to: 'SENT', actors: ['STAFF'], label: 'Gửi Labo' },
    { to: 'CANCELLED', actors: ['STAFF'], label: 'Hủy đơn' },
  ],
  SENT: [
    { to: 'RECEIVED_BY_LAB', actors: ['LAB', 'STAFF'], label: 'Labo đã nhận' },
    { to: 'CANCELLED', actors: ['STAFF'], label: 'Hủy đơn' },
  ],
  RECEIVED_BY_LAB: [
    { to: 'IN_PRODUCTION', actors: ['LAB', 'STAFF'], label: 'Bắt đầu sản xuất' },
    { to: 'CANCELLED', actors: ['STAFF'], label: 'Hủy đơn' },
  ],
  IN_PRODUCTION: [
    { to: 'TRY_IN', actors: ['LAB', 'STAFF'], label: 'Gửi thử sườn' },
    { to: 'FINISHING', actors: ['LAB', 'STAFF'], label: 'Hoàn thiện' },
  ],
  TRY_IN: [
    { to: 'FINISHING', actors: ['STAFF'], label: 'Thử đạt' },
    { to: 'RETURNED_FOR_ADJUST', actors: ['STAFF'], label: 'Cần chỉnh' },
  ],
  RETURNED_FOR_ADJUST: [{ to: 'IN_PRODUCTION', actors: ['LAB', 'STAFF'], label: 'Labo nhận chỉnh' }],
  FINISHING: [{ to: 'DELIVERED', actors: ['LAB', 'STAFF'], label: 'Đã giao về' }],
  DELIVERED: [
    { to: 'ACCEPTED', actors: ['STAFF'], label: 'QC đạt' },
    { to: 'QC_FAILED', actors: ['STAFF'], label: 'QC không đạt' },
  ],
  QC_FAILED: [{ to: 'RETURNED_FOR_ADJUST', actors: ['STAFF'], label: 'Gửi lại chỉnh' }],
  ACCEPTED: [{ to: 'SEATED', actors: ['STAFF'], label: 'Đã gắn cho khách' }],
  SEATED: [],
  CANCELLED: [],
};

export const LAB_STATUS_LABEL: Record<LabStatus, string> = {
  DRAFT: 'Nháp', SENT: 'Đã gửi Labo', RECEIVED_BY_LAB: 'Labo đã nhận', IN_PRODUCTION: 'Đang sản xuất',
  TRY_IN: 'Thử trên khách', RETURNED_FOR_ADJUST: 'Gửi lại chỉnh', FINISHING: 'Hoàn thiện', DELIVERED: 'Đã giao về',
  QC_FAILED: 'QC không đạt', ACCEPTED: 'QC đạt', SEATED: 'Đã gắn cho khách', CANCELLED: 'Đã hủy',
};

export function allowedTransitions(from: LabStatus, actor: ActorType, opts: { hasTryIn?: boolean } = {}) {
  return LAB_TRANSITIONS[from].filter(
    (t) =>
      t.actors.includes(actor) &&
      // IN_PRODUCTION → TRY_IN chỉ khi đơn có bước thử; → FINISHING chỉ khi không thử hoặc đã thử xong
      !(from === 'IN_PRODUCTION' && t.to === 'TRY_IN' && opts.hasTryIn === false),
  );
}

export function assertTransition(from: LabStatus, to: LabStatus, actor: ActorType, opts: { hasTryIn?: boolean; note?: string | null } = {}) {
  const ok = allowedTransitions(from, actor, opts).some((t) => t.to === to);
  if (!ok) {
    throw new DomainError('INVALID_TRANSITION', `Không thể chuyển đơn Labo từ "${LAB_STATUS_LABEL[from]}" sang "${LAB_STATUS_LABEL[to]}"`, 422, { from, to });
  }
  if ((to === 'CANCELLED' || to === 'RETURNED_FOR_ADJUST') && !opts.note?.trim()) {
    throw new DomainError('REASON_REQUIRED', 'Bắt buộc ghi lý do / ghi chú', 422);
  }
}
