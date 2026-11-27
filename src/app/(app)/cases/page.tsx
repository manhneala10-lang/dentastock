import Link from 'next/link';
import { requireUser } from '@/server/auth';
import { currentBranch } from '@/server/context';
import { prisma } from '@/server/db';
import { fmtDayMonthTime, initials } from '@/lib/format';

const ST: Record<string, [string, string]> = { PLANNED: ['Đã lên lịch', 'b-gry'], IN_PROGRESS: ['Đang làm', 'b-blu'], COMPLETED: ['Đã xuất vật tư', 'b-grn'], CANCELLED: ['Đã hủy', 'b-gry'] };

export default async function CasesPage() {
  const user = await requireUser();
  const { branch } = await currentBranch(user);
  const cases = await prisma.treatmentCase.findMany({ where: { branchId: branch.id }, include: { patient: true, procedure: true }, orderBy: [{ status: 'asc' }, { performedAt: 'desc' }], take: 100 });
  const doctors = new Map((await prisma.user.findMany({ where: { id: { in: cases.map((c) => c.doctorId) } } })).map((u) => [u.id, u.fullName]));
  return (
    <div className="content">
      <div className="page-head"><div><h1>Ca điều trị</h1><p className="sub">Xác nhận xuất vật tư theo định mức cho từng ca</p></div></div>
      <section className="card scroll-x">
        <table className="tbl">
          <thead><tr><th>Ca</th><th>Khách</th><th>Thủ thuật</th><th>Răng</th><th>Bác sĩ</th><th>Ghế</th><th>Thời gian</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id}>
                <td className="strong nowrap">{c.caseNo}</td>
                <td className="nowrap">{initials(c.patient.fullName)} – {c.patient.code}</td>
                <td>{c.procedure.name}</td>
                <td>{c.toothNos.join(', ') || '—'}</td>
                <td className="nowrap">{doctors.get(c.doctorId) ?? ''}</td>
                <td>{c.chairCode ?? '—'}</td>
                <td className="nowrap">{fmtDayMonthTime(c.performedAt)}</td>
                <td><span className={`badge ${ST[c.status]?.[1]}`}>{ST[c.status]?.[0]}</span></td>
                <td>{c.status !== 'COMPLETED' && c.status !== 'CANCELLED' ? <Link className="btn sm pri" href={`/cases/${c.id}/issue`}>Xuất vật tư</Link> : <Link className="btn sm" href={`/cases/${c.id}/issue`}>Xem</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
