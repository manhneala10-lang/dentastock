import { requireUser, assertPermission, can } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { labBoard } from '@/server/queries';
import { allowedTransitions, type LabStatus } from '@/domain/lab/stateMachine';
import { fmtDayMonth, fmtDayMonthTime } from '@/lib/format';
import { CardActions } from './CardActions';

const COLUMNS: { title: string; statuses: LabStatus[] }[] = [
  { title: 'Nháp / Đã gửi Labo', statuses: ['DRAFT', 'SENT'] },
  { title: 'Labo đang làm', statuses: ['RECEIVED_BY_LAB', 'IN_PRODUCTION', 'RETURNED_FOR_ADJUST', 'FINISHING'] },
  { title: 'Thử trên khách', statuses: ['TRY_IN'] },
  { title: 'Đã giao · chờ QC', statuses: ['DELIVERED', 'QC_FAILED'] },
  { title: 'QC đạt · chờ gắn', statuses: ['ACCEPTED'] },
];
const NOTE_REQUIRED = ['CANCELLED', 'RETURNED_FOR_ADJUST', 'QC_FAILED'];

export default async function LabOrdersPage() {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  assertPermission(user, 'lab_order.view', branch.id);
  const orders = await labBoard(branch.id);
  const red = orders.filter((o) => o.risk.level === 'RED').length;
  const canMove = can(user, 'lab_order.update_status');
  const canQc = can(user, 'lab_order.qc');
  return (
    <div className="content wide">
      <div className="page-head">
        <div><h1>Đơn Labo</h1><p className="sub">{orders.length} đơn đang mở · {red} đơn mức đỏ</p></div>
        <span style={{ display: 'flex', gap: 12, fontSize: 12, color: '#475467', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 18, height: 3, background: '#C4320A' }} />Đỏ: quá hạn / hẹn gắn &lt; 48 giờ</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 18, height: 3, background: '#D97706' }} />Vàng: còn 1 ngày</span>
        </span>
      </div>
      <div className="kanban">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status as LabStatus));
          return (
            <section key={col.title} className="col" aria-label={col.title}>
              <div className="colh"><span>{col.title}</span><span className="badge b-gry">{list.length}</span></div>
              {list.map((o) => {
                const opts = allowedTransitions(o.status as LabStatus, 'STAFF', { hasTryIn: o.hasTryIn })
                  .filter((t) => (['ACCEPTED', 'QC_FAILED'].includes(t.to) ? canQc : canMove))
                  .map((t) => ({ to: t.to, label: t.label, needsNote: NOTE_REQUIRED.includes(t.to) }));
                const tone = o.risk.level === 'RED' ? 'red' : o.risk.level === 'AMBER' ? 'amb' : '';
                const badge = o.status === 'QC_FAILED' ? ['b-red', 'QC không đạt'] : o.status === 'DELIVERED' ? ['b-blu', 'Chờ QC'] : o.status === 'ACCEPTED' ? ['b-grn', 'Sẵn sàng'] : o.status === 'TRY_IN' ? ['b-blu', 'Thử sườn'] : o.status === 'DRAFT' ? ['b-gry', 'Nháp'] : tone ? [tone === 'red' ? 'b-red' : 'b-amb', o.risk.label] : o.priority === 'URGENT' ? ['b-red', 'Gấp'] : ['b-gry', 'Thường'];
                return (
                  <article key={o.id} className={`kc ${tone}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><b>{o.orderNo.replace(/^LB-[A-Z0-9]+-\d{4}-/, 'LB-')}</b><span className={`badge ${badge[0]}`}>{badge[1]}</span></div>
                    <div>{o.summary}</div>
                    <div className="krow"><span>{o.patientLabel}</span><span>{o.lab.name}</span></div>
                    <div className="krow"><span>{o.status === 'DELIVERED' || o.status === 'ACCEPTED' ? <>Giao <b>{fmtDayMonth(o.deliveredAt)}</b></> : <>Hạn <b>{fmtDayMonth(o.dueDate)}</b></>}</span><span>Gắn <b>{fmtDayMonthTime(o.appointmentAt) || '—'}</b></span></div>
                    {(o.roundNo > 1 || o.fileCount > 0 || o.qcFailReason) && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{o.roundNo > 1 && <span className="badge b-gry">Vòng {o.roundNo}</span>}{o.fileCount > 0 && <span className="badge b-gry">{o.fileCount} file</span>}{o.qcFailReason && <span className="badge b-red">Lỗi: {o.qcFailReason}</span>}</div>}
                    <CardActions id={o.id} options={opts} />
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
