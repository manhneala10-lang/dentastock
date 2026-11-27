import Link from 'next/link';
import { can, requireUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { addDays, vnDate, vnToUtc, fmtDateTime } from '@/lib/time';
import { ROLE_LABEL } from '@/lib/permissions';

export const metadata = { title: 'Tổng quan' };
export default async function Dashboard() {
  const u = await requireUser();
  const today = vnDate();
  const since = vnToUtc(today);
  const [newLeads, todayLeads, due, booked, review, unreviewed, lastRun, openOpp, tasks] = await Promise.all([
    can(u, 'crm.report') ? prisma.lead.count({ where: { status: 'NEW', isTest: false } }) : null,
    can(u, 'crm.report') ? prisma.lead.count({ where: { createdAt: { gte: since }, isTest: false } }) : null,
    can(u, 'crm.view') ? prisma.lead.count({ where: { followUpAt: { lte: vnToUtc(addDays(today, 1)) }, status: { in: ['NEW', 'CONTACTED', 'BOOKED'] } } }) : null,
    can(u, 'crm.report') ? prisma.lead.count({ where: { appointmentAt: { gte: since, lt: vnToUtc(addDays(today, 1)) } } }) : null,
    can(u, 'content.view') ? prisma.content.count({ where: { status: 'IN_REVIEW' } }) : null,
    can(u, 'content.view') ? prisma.content.count({ where: { livePath: { not: null }, requiresMedicalReview: true, medicalReviewedAt: null } }) : null,
    can(u, 'seo.view') ? prisma.jobRun.findFirst({ orderBy: { startedAt: 'desc' } }) : null,
    can(u, 'seo.view') ? prisma.opportunity.count({ where: { status: 'OPEN', isDemo: false } }) : null,
    can(u, 'seo.view') ? prisma.seoTask.count({ where: { status: { in: ['TODO', 'IN_PROGRESS'] }, dueDate: { lte: new Date(`${today}T00:00:00Z`) } } }) : null,
  ]);
  const K = ({ v, l, href }: { v: number | string | null; l: string; href: string }) => (v == null ? null : <Link href={href} className="kpi"><div className="v">{v}</div><div className="l">{l}</div></Link>);
  return (
    <>
      <h1>Xin chào, {u.fullName}</h1>
      <p className="sub">{ROLE_LABEL[u.role]} · {today}</p>
      <div className="grid4">
        <K v={todayLeads} l="Yêu cầu đặt lịch hôm nay" href="/admin/khach-hang/" />
        <K v={newLeads} l="Yêu cầu mới chưa liên hệ" href="/admin/khach-hang/?status=NEW" />
        <K v={due} l="Cần gọi lại / theo dõi" href="/admin/khach-hang/?due=1" />
        <K v={booked} l="Lịch hẹn đã xác nhận hôm nay" href="/admin/khach-hang/?status=BOOKED" />
        <K v={review} l="Nội dung chờ duyệt" href="/admin/noi-dung/?status=IN_REVIEW" />
        <K v={unreviewed} l="Bài đang công khai chưa duyệt chuyên môn (từ site cũ)" href="/admin/noi-dung/?review=pending" />
        <K v={openOpp} l="Cơ hội SEO mới (dữ liệu thật)" href="/admin/seo/" />
        <K v={tasks} l="Nhiệm vụ SEO đến hạn" href="/admin/seo/lich/" />
      </div>
      {lastRun && <p className="small muted" style={{ marginTop: 16 }}>Vòng SEO gần nhất: {fmtDateTime(lastRun.startedAt)} — {lastRun.status}</p>}
    </>
  );
}
