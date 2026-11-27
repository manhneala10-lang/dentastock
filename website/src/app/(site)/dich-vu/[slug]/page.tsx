import { ContentView } from '@/components/site/ContentView';
import { getLiveByPath } from '@/lib/content';
import { contentMetadata, liveOr404 } from '@/lib/public';

export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P) {
  const c = await getLiveByPath(`/dich-vu/${params.slug}/`);
  return contentMetadata(c?.type === 'SERVICE' ? c : null);
}

export default async function Detail({ params }: P) {
  const c = await liveOr404(`/dich-vu/${params.slug}/`, ['SERVICE']);
  return <ContentView c={c} />;
}
