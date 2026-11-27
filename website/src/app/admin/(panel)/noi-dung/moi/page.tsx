import type { ContentType } from '@prisma/client';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ContentEditor } from '@/components/admin/ContentEditor';
import { Flash } from '@/components/admin/Flash';
import { TYPE_LABEL } from '@/lib/content';

export const metadata = { title: 'Tạo nội dung' };
export default async function NewContent({ searchParams }: { searchParams: Record<string, string> }) {
  const user = await requirePermission('content.edit');
  const type = (Object.keys(TYPE_LABEL).includes(searchParams.type) ? searchParams.type : 'POST') as ContentType;
  const [categories, authors] = await Promise.all([prisma.category.findMany({ orderBy: { name: 'asc' } }), prisma.author.findMany({ orderBy: { name: 'asc' } })]);
  return (
    <>
      <h1>Tạo {TYPE_LABEL[type].toLowerCase()}</h1>
      <Flash sp={searchParams} />
      <ContentEditor user={user} type={type} c={null} categories={categories} authors={authors} revisions={[]} cannibal={[]} />
    </>
  );
}
