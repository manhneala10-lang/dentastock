import { ContentView } from '@/components/site/ContentView';
import { getLiveByPath } from '@/lib/content';
import { contentMetadata, liveOr404 } from '@/lib/public';

export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P) {
  const c = await getLiveByPath(`/hoi-dap-chuyen-gia/${params.slug}/`);
  return contentMetadata(c?.type === 'FAQ' ? c : null);
}

export default async function Detail({ params }: P) {
  const c = await liveOr404(`/hoi-dap-chuyen-gia/${params.slug}/`, ['FAQ']);
  return <ContentView c={c} />;
}
