import { ContentView } from '@/components/site/ContentView';
import { getLiveByPath } from '@/lib/content';
import { contentMetadata, liveOr404 } from '@/lib/public';

export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P) {
  const c = await getLiveByPath(`/bac-si/${params.slug}/`);
  return contentMetadata(c?.type === 'DOCTOR' ? c : null);
}

export default async function Detail({ params }: P) {
  const c = await liveOr404(`/bac-si/${params.slug}/`, ['DOCTOR']);
  return <ContentView c={c} />;
}
