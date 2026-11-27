import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ContentEditor } from '@/components/admin/ContentEditor';
import { Flash } from '@/components/admin/Flash';
import { TYPE_LABEL } from '@/lib/content';

export const metadata = { title: 'Sửa nội dung' };
export default async function EditContent({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  const user = await requirePermission('content.view');
  const c = await prisma.content.findUnique({ where: { id: params.id } });
  if (!c) notFound();
  const [categories, authors, revisions, cannibal] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
    prisma.author.findMany({ orderBy: { name: 'asc' } }),
    prisma.contentRevision.findMany({ where: { contentId: c.id }, orderBy: { version: 'desc' }, take: 30 }),
    c.focusKeyword
      ? prisma.content.findMany({ where: { focusKeyword: { equals: c.focusKeyword, mode: 'insensitive' }, NOT: { id: c.id } }, select: { title: true, path: true } })
      : Promise.resolve([]),
  ]);
  return (
    <>
      <h1>{TYPE_LABEL[c.type]}: {c.title}</h1>
      <p className="sub">Sửa bản làm việc. Bản đang công khai không thay đổi cho tới khi được duyệt và xuất bản lại.</p>
      <Flash sp={searchParams} />
      <ContentEditor user={user} type={c.type} c={c} categories={categories} authors={authors} revisions={revisions} cannibal={cannibal} />
    </>
  );
}
