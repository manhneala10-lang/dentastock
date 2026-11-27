import '../site.css';
import { getSettingUncached } from '@/lib/settings';
import { TopBar, Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { themeVars } from '@/lib/theme';
import { requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

/** Xem trước dùng cấu hình site BẢN NHÁP; chỉ người đăng nhập admin truy cập được */
export default async function PreviewLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  const site = await getSettingUncached('site', 'draft');
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeVars(site) }} />
      <TopBar site={site} />
      <Header site={site} />
      <main id="main">{children}</main>
      <Footer site={site} />
    </>
  );
}
