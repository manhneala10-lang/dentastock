import Link from 'next/link';
import { PageHero } from '@/components/site/Page';
import { buildMetadata } from '@/lib/seo/meta';
import { getSetting } from '@/lib/settings';
import { env } from '@/lib/env';
import { warrantyConnected } from '@/lib/warranty';
import { WarrantyForm } from './WarrantyForm';

export const metadata = buildMetadata({
  title: 'Tra cứu bảo hành',
  description: 'Tra cứu thông tin bảo hành răng sứ, Implant tại Nha khoa Đức Hậu bằng mã thẻ bảo hành.',
  path: '/kiem-tra-bao-hanh/',
});

export default async function Warranty() {
  const site = await getSetting('site');
  const connected = warrantyConnected();
  return (
    <>
      <PageHero crumbs={[{ name: 'Tra cứu bảo hành', path: '/kiem-tra-bao-hanh/' }]} eyebrow="Bảo hành" title="Tra cứu" accent="bảo hành." lead="Nhập mã trên thẻ bảo hành và 4 số cuối điện thoại đã đăng ký khi điều trị." />
      <div className="container page-body contact-grid">
        <div>
          {!connected && (
            <p className="notice">
              Tra cứu trực tuyến đang chờ kết nối với hệ thống quản lý bảo hành của phòng khám.
              {env.warrantyFallbackUrl ? (
                <> Bạn có thể dùng <a href={env.warrantyFallbackUrl} target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>trang tra cứu hiện hành</a>.</>
              ) : null}{' '}
              Hoặc gọi <a href={`tel:${site.hotline}`}><strong>{site.hotlineDisplay}</strong></a>.
            </p>
          )}
          <WarrantyForm hotline={site.hotlineDisplay} />
        </div>
        <div className="prose">
          <h2 style={{ marginTop: 0 }}>Điều kiện bảo hành</h2>
          <p>Thời hạn và điều kiện bảo hành khác nhau theo loại phục hình. Xem chi tiết tại <Link href="/chinh-sach-bao-hanh/">chính sách bảo hành</Link>.</p>
          <p>Khi đến bảo hành, vui lòng mang theo thẻ bảo hành và giấy tờ tùy thân.</p>
        </div>
      </div>
    </>
  );
}
