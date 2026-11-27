import { ContentView } from '@/components/site/ContentView';
import { getLiveByPath } from '@/lib/content';
import { contentMetadata, liveOr404 } from '@/lib/public';

export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P) {
  const c = await getLiveByPath(`/${params.slug}/`);
  return contentMetadata(c && ['POST', 'PAGE'].includes(c.type) ? c : null);
}

export default async function ContentPage({ params }: P) {
  const c = await liveOr404(`/${params.slug}/`, ['POST', 'PAGE']);
  return <ContentView c={c} />;
}
