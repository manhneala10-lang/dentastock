import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { snapshotOf } from '@/lib/content';
import { ContentView } from '@/components/site/ContentView';

export default async function PreviewContent({ params }: { params: { id: string } }) {
  await requirePermission('content.view');
  const c = await prisma.content.findUnique({ where: { id: params.id } });
  if (!c) notFound();
  return <ContentView preview c={{ ...snapshotOf(c), id: c.id, publishedAt: c.publishedAt, updatedAt: c.updatedAt }} />;
}
