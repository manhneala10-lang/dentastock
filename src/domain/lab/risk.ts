import type { LabStatus } from './stateMachine';
import { daysBetween } from '../../lib/format';

export type RiskLevel = 'RED' | 'AMBER' | 'OK' | 'NONE';
const DONE: LabStatus[] = ['ACCEPTED', 'SEATED', 'CANCELLED'];
const BEFORE_FINISHING: LabStatus[] = ['DRAFT', 'SENT', 'RECEIVED_BY_LAB', 'IN_PRODUCTION', 'TRY_IN', 'RETURNED_FOR_ADJUST'];
const NOT_DELIVERED: LabStatus[] = [...BEFORE_FINISHING, 'FINISHING'];

/** Mức cảnh báo đơn Labo theo FR-E04. */
export function labRisk(o: { status: LabStatus; dueDate: Date; appointmentAt: Date | null }, now = new Date()): { level: RiskLevel; label: string } {
  if (DONE.includes(o.status)) return { level: 'NONE', label: '' };
  const hoursToAppt = o.appointmentAt ? (o.appointmentAt.getTime() - now.getTime()) / 3_600_000 : Infinity;
  const msToDue = o.dueDate.getTime() - now.getTime();
  if (NOT_DELIVERED.includes(o.status) && msToDue < 0) {
    const days = Math.max(1, Math.ceil(-msToDue / 86_400_000));
    return { level: 'RED', label: `Quá hạn ${days} ngày` };
  }
  // Hẹn gắn trong 2 ngày lịch tới (hôm nay, mai, ngày kia) mà chưa QC đạt → đỏ.
  // Diễn giải này thỏa cả quy tắc "trong 48 giờ" lẫn ví dụ AC của FR-E04 (09/12 08:00 → hẹn 11/12 09:00).
  if (o.appointmentAt && hoursToAppt > -24 && daysBetween(now, o.appointmentAt) <= 2) return { level: 'RED', label: 'Hẹn gắn < 48h' };
  if (BEFORE_FINISHING.includes(o.status) && msToDue < 86_400_000 * 1.5) return { level: 'AMBER', label: 'Còn 1 ngày' };
  return { level: 'OK', label: 'Đúng tiến độ' };
}
