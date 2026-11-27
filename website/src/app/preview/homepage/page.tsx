import { requirePermission } from '@/lib/auth';
import { getSettingUncached } from '@/lib/settings';
import { HomeView } from '@/components/home/HomeView';
import { resolveNews } from '@/lib/home';
import { prisma } from '@/lib/db';
import type { HomepageSettings } from '@/lib/settings-defaults';

/** ?version=N để xem một phiên bản cũ trước khi khôi phục */
export default async function PreviewHome({ searchParams }: { searchParams: { version?: string } }) {
  await requirePermission('homepage.edit');
  let home = await getSettingUncached('homepage', 'draft');
  if (searchParams.version) {
    const rev = await prisma.settingRevision.findUnique({ where: { key_version: { key: 'homepage', version: Number(searchParams.version) } } });
    if (rev) home = rev.value as unknown as HomepageSettings;
  }
  const site = await getSettingUncached('site', 'draft');
  return (
    <>
      <div style={{ background: '#fff3cd', borderBottom: '1px solid #e6cf85', padding: '8px 16px', fontSize: 13, textAlign: 'center', position: 'relative', zIndex: 50 }}>
        Xem trước trang chủ ({searchParams.version ? `phiên bản ${searchParams.version}` : 'bản nháp'}) — chưa công khai
      </div>
      <HomeView home={home} site={site} news={await resolveNews(home)} />
    </>
  );
}
