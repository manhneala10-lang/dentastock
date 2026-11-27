import type { Metadata } from 'next';
import { getSetting } from '@/lib/settings';
import { HomeView } from '@/components/home/HomeView';
import { buildMetadata } from '@/lib/seo/meta';
import { resolveNews } from '@/lib/home';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    title: 'Nha khoa Đức Hậu – Chỉnh nha, Implant, răng sứ tại Thái Bình',
    description: 'Nha khoa Quốc tế Đức Hậu do BS.CK I Bùi Đức Hậu phụ trách chuyên môn: chỉnh nha, cấy ghép Implant, răng sứ & Veneer, nhổ răng khôn. 213 Lê Quý Đôn, P. Thái Bình, Hưng Yên.',
    path: '/',
  });
}

export default async function HomePage() {
  const [home, site] = await Promise.all([getSetting('homepage'), getSetting('site')]);
  const news = await resolveNews(home);
  return <HomeView home={home} site={site} news={news} />;
}
