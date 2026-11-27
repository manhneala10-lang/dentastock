import { ContentView } from '@/components/site/ContentView';
import { getLiveByPath } from '@/lib/content';
import { contentMetadata, liveOr404 } from '@/lib/public';

export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P) {
  const c = await getLiveByPath(`/ca-dieu-tri/${params.slug}/`);
  return contentMetadata(c?.type === 'CASE' ? c : null);
}

export default async function Detail({ params }: P) {
  const c = await liveOr404(`/ca-dieu-tri/${params.slug}/`, ['CASE']);
  return <ContentView c={c} />;
}
